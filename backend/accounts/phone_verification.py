"""Confirmation du numéro de téléphone par code OTP envoyé par SMS."""

from __future__ import annotations

import hmac
import random
from datetime import timedelta

from django.utils import timezone

from .email_confirmation import send_welcome_email
from .mail import brand_context, expose_dev_codes
from .models import PhoneVerificationCode, User
from .sms import mask_phone, normalize_phone, send_sms

CODE_TTL_MINUTES = 10
RESEND_COOLDOWN_SECONDS = 60
MAX_ATTEMPTS = 5

INVALID_CODE = "Code invalide ou expiré."


def _generate_code():
    return f"{random.randint(100000, 999999)}"


def request_phone_verification(user: User, telephone: str = ""):
    """
    Envoie un code par SMS. Si `telephone` est fourni, il remplace le numéro du compte.
    Retourne (ok, payload) ; payload contient `retry_after` en cas d'envoi trop rapproché.
    """
    raw = (telephone or "").strip() or user.telephone
    number = normalize_phone(raw)
    if not number:
        return False, {"error": "Numéro de téléphone invalide."}

    if telephone and telephone.strip() != user.telephone:
        user.telephone = telephone.strip()[:20]
        user.telephone_verifie = False
        user.save(update_fields=["telephone", "telephone_verifie", "updated_at"])
    elif user.telephone_verifie:
        return True, {
            "message": "Ce numéro de téléphone est déjà confirmé.",
            "already_verified": True,
        }

    last = PhoneVerificationCode.objects.filter(user=user, used_at__isnull=True).first()
    if last:
        elapsed = (timezone.now() - last.created_at).total_seconds()
        if elapsed < RESEND_COOLDOWN_SECONDS:
            wait = int(RESEND_COOLDOWN_SECONDS - elapsed) + 1
            return False, {
                "error": f"Patientez {wait} s avant de demander un nouveau code.",
                "retry_after": wait,
            }

    code = _generate_code()
    PhoneVerificationCode.objects.filter(user=user, used_at__isnull=True).delete()
    verification = PhoneVerificationCode.objects.create(
        user=user,
        telephone=number,
        code=code,
        expires_at=timezone.now() + timedelta(minutes=CODE_TTL_MINUTES),
    )

    app_name = brand_context()["app_name"]
    message = (
        f"{app_name} : votre code de confirmation est {code}. "
        f"Il expire dans {CODE_TTL_MINUTES} min. Ne le partagez avec personne."
    )
    if not send_sms(number, message, purpose="verification_telephone", user=user):
        verification.delete()
        return False, {
            "error": "L'envoi du SMS a échoué. Réessayez plus tard ou confirmez par e-mail."
        }

    payload = {
        "message": f"Un code a été envoyé par SMS au {mask_phone(number)}.",
        "telephone": mask_phone(number),
    }
    if expose_dev_codes():
        payload["dev_code"] = code
    return True, payload


def confirm_phone(user: User, code: str):
    """Valide le code SMS. Retourne (ok, message)."""
    code = (code or "").strip()
    if not code:
        return False, "Le code est requis."

    if user.telephone_verifie:
        return True, "Ce numéro de téléphone est déjà confirmé."

    verification = PhoneVerificationCode.objects.filter(
        user=user,
        used_at__isnull=True,
        expires_at__gte=timezone.now(),
    ).first()
    if not verification or verification.telephone != normalize_phone(user.telephone):
        return False, INVALID_CODE

    if not hmac.compare_digest(verification.code, code):
        verification.attempts += 1
        if verification.attempts >= MAX_ATTEMPTS:
            verification.delete()
            return False, "Trop d'essais. Demandez un nouveau code."
        verification.save(update_fields=["attempts"])
        return False, INVALID_CODE

    was_verified = user.est_verifie
    user.telephone_verifie = True
    user.est_verifie = True
    user.save(update_fields=["telephone_verifie", "est_verifie", "updated_at"])
    verification.used_at = timezone.now()
    verification.save(update_fields=["used_at"])
    PhoneVerificationCode.objects.filter(user=user, used_at__isnull=True).delete()

    if not was_verified:
        send_welcome_email(user)
        return True, "Numéro confirmé : votre compte est activé. Bienvenue !"
    return True, "Numéro de téléphone confirmé."
