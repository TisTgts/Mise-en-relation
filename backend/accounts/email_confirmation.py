"""Confirmation d'e-mail à l'inscription + message de bienvenue."""

from __future__ import annotations

import random
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .mail import brand_context, send_templated_email
from .models import EmailConfirmationCode, User

CODE_TTL_MINUTES = 30


def _generate_code():
    return f"{random.randint(100000, 999999)}"


def send_confirmation_email(user: User) -> str:
    """Crée un code et envoie l'e-mail de confirmation. Retourne le code."""
    code = _generate_code()
    EmailConfirmationCode.objects.filter(user=user, used_at__isnull=True).delete()
    EmailConfirmationCode.objects.create(
        user=user,
        code=code,
        expires_at=timezone.now() + timedelta(minutes=CODE_TTL_MINUTES),
    )
    brand = brand_context()
    send_templated_email(
        user.email,
        f"{brand['app_name']} — confirmez votre inscription",
        "email_confirmation",
        {
            "first_name": user.first_name or "",
            "code": code,
            "ttl_minutes": CODE_TTL_MINUTES,
        },
    )
    return code


def send_welcome_email(user: User) -> None:
    brand = brand_context()
    send_templated_email(
        user.email,
        f"Bienvenue sur {brand['app_name']}",
        "welcome",
        {
            "first_name": user.first_name or "",
            "account_type": user.type_utilisateur,
        },
    )


def request_email_confirmation(email: str = "", user: User | None = None):
    """
    Renvoie un code de confirmation.
    Ne révèle jamais si l'e-mail est inconnu (appel public).
    """
    response = {
        "message": (
            "Si un compte non confirmé existe pour cet e-mail, "
            "un nouveau code a été envoyé."
        ),
    }

    target = user
    if target is None:
        email = (email or "").strip().lower()
        if not email:
            return response
        target = User.objects.filter(email__iexact=email).first()

    if not target:
        return response

    if target.est_verifie:
        response["message"] = "Cette adresse e-mail est déjà confirmée."
        response["already_verified"] = True
        return response

    code = send_confirmation_email(target)
    if settings.DEBUG:
        response["dev_code"] = code
    return response


def confirm_email(email: str, code: str):
    email = (email or "").strip().lower()
    code = (code or "").strip()

    if not email or not code:
        return False, "E-mail et code sont requis.", None

    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return False, "Code invalide ou expiré.", None

    if user.est_verifie:
        return True, "Cette adresse e-mail est déjà confirmée.", user

    confirmation = (
        EmailConfirmationCode.objects.filter(
            user=user,
            code=code,
            used_at__isnull=True,
            expires_at__gte=timezone.now(),
        )
        .order_by("-created_at")
        .first()
    )
    if not confirmation:
        return False, "Code invalide ou expiré.", None

    user.est_verifie = True
    user.save(update_fields=["est_verifie", "updated_at"])
    confirmation.used_at = timezone.now()
    confirmation.save(update_fields=["used_at"])
    EmailConfirmationCode.objects.filter(user=user, used_at__isnull=True).delete()
    send_welcome_email(user)
    return True, "Adresse e-mail confirmée. Un message de bienvenue vous a été envoyé.", user
