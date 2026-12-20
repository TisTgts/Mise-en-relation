"""Paiement des formules Premium et activation de l'abonnement."""

from __future__ import annotations

import calendar
import re
import uuid
from datetime import date, timedelta

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from accounts.models import ProfileClient, ProfileFournisseur
from accounts.sms import normalize_phone

from . import orange_money
from .models import Paiement, PlanAbonnement

ORANGE_BF_PREFIX = "+226"
PAYMENT_LOCK_SECONDS = 120


class PaymentError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def add_months(start: date, months: int) -> date:
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    day = min(start.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def profile_for(user):
    if user.type_utilisateur == 'client':
        return ProfileClient.objects.get_or_create(user=user)[0]
    if user.type_utilisateur == 'fournisseur':
        return ProfileFournisseur.objects.get_or_create(user=user)[0]
    return None


def premium_until(profile) -> date | None:
    """Date de fin du Premium en cours, ou None s'il n'y en a pas."""
    if profile is None or profile.abonnement_type != 'premium' or not profile.abonnement_actif:
        return None
    today = timezone.localdate()
    if profile.abonnement_fin and profile.abonnement_fin >= today:
        return profile.abonnement_fin
    return None


def orange_money_msisdn(telephone: str) -> str:
    number = normalize_phone(telephone)
    if not number.startswith(ORANGE_BF_PREFIX):
        raise PaymentError("Saisissez un numéro Orange Money du Burkina Faso (+226).")
    local = number[len(ORANGE_BF_PREFIX):]
    if len(local) != 8:
        raise PaymentError("Numéro Orange Money invalide (8 chiffres attendus).")
    return local


def _new_reference() -> str:
    return f"PAY{timezone.now():%y%m%d}{uuid.uuid4().hex[:10].upper()}"


@transaction.atomic
def activate_subscription(paiement: Paiement) -> None:
    """Passe le compte en Premium. Prolonge la période en cours s'il y en a une."""
    paiement = Paiement.objects.select_for_update().get(pk=paiement.pk)
    if paiement.periode_fin:
        return

    profile = profile_for(paiement.user)
    profile = type(profile).objects.select_for_update().get(pk=profile.pk)
    today = timezone.localdate()
    current_end = premium_until(profile)
    start = current_end + timedelta(days=1) if current_end else today
    end = add_months(start, paiement.duree_mois) - timedelta(days=1)

    if not current_end or not profile.abonnement_debut:
        profile.abonnement_debut = start
    profile.abonnement_type = 'premium'
    profile.abonnement_actif = True
    profile.abonnement_fin = end
    profile.save(update_fields=[
        'abonnement_type', 'abonnement_actif', 'abonnement_debut', 'abonnement_fin', 'updated_at',
    ])

    paiement.statut = Paiement.STATUT_REUSSI
    paiement.periode_debut = start
    paiement.periode_fin = end
    paiement.save(update_fields=['statut', 'periode_debut', 'periode_fin', 'updated_at'])


def pay_with_orange_money(user, plan_id, telephone: str, otp: str) -> Paiement:
    plan = PlanAbonnement.objects.filter(pk=plan_id, actif=True).first()
    if plan is None or plan.prix <= 0:
        raise PaymentError("Cette formule n'est pas disponible.")
    if plan.cible != user.type_utilisateur:
        raise PaymentError("Cette formule ne correspond pas à votre type de compte.", 403)

    otp = re.sub(r"\s", "", otp or "")
    if not re.fullmatch(r"\d{4,8}", otp):
        raise PaymentError("Saisissez le code OTP reçu d'Orange Money.")
    msisdn = orange_money_msisdn(telephone)

    lock_key = f"payments:lock:{user.pk}"
    if not cache.add(lock_key, 1, PAYMENT_LOCK_SECONDS):
        raise PaymentError("Un paiement est déjà en cours. Patientez quelques instants.", 409)

    try:
        paiement = Paiement.objects.create(
            user=user,
            plan=plan,
            reference=_new_reference(),
            moyen='orange_money',
            montant=plan.prix,
            duree_mois=plan.duree_mois,
            telephone=f"{ORANGE_BF_PREFIX}{msisdn}",
        )
        try:
            result = orange_money.pay(msisdn, plan.prix, otp, paiement.reference)
        except orange_money.OrangeMoneyNotConfigured as exc:
            paiement.statut = Paiement.STATUT_ECHOUE
            paiement.operateur_message = str(exc)
            paiement.save(update_fields=['statut', 'operateur_message', 'updated_at'])
            raise PaymentError(str(exc), 503)

        paiement.operateur_transaction_id = result.transaction_id[:100]
        paiement.operateur_message = result.message
        if result.ok is True:
            paiement.save(update_fields=['operateur_transaction_id', 'operateur_message', 'updated_at'])
            activate_subscription(paiement)
        elif result.ok is False:
            paiement.statut = Paiement.STATUT_ECHOUE
            paiement.save(update_fields=[
                'statut', 'operateur_transaction_id', 'operateur_message', 'updated_at',
            ])
        else:
            paiement.statut = Paiement.STATUT_A_VERIFIER
            paiement.save(update_fields=[
                'statut', 'operateur_transaction_id', 'operateur_message', 'updated_at',
            ])
        paiement.refresh_from_db()
        return paiement
    finally:
        cache.delete(lock_key)
