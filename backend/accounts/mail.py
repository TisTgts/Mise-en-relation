"""Envoi d'e-mails transactionnels (From / Reply-To / journalisation)."""

from __future__ import annotations

import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)


def brand_context():
    """Infos affichées dans les e-mails (marque, liens, support)."""
    app_name = getattr(settings, "APP_NAME", "AppName") or "AppName"
    frontend = (getattr(settings, "FRONTEND_URL", "") or "").rstrip("/")
    support = getattr(settings, "EMAIL_REPLY_TO", "") or getattr(
        settings, "DEFAULT_FROM_EMAIL", ""
    )
    return {
        "app_name": app_name,
        "frontend_url": frontend,
        "support_email": support,
        "login_url": f"{frontend}/login" if frontend else "",
        "confirm_url": f"{frontend}/confirm-email" if frontend else "",
        "reset_url": f"{frontend}/reset-password" if frontend else "",
    }


def from_email():
    return getattr(settings, "DEFAULT_FROM_EMAIL", None) or "noreply@localhost"


def expose_dev_codes():
    """
    En DEBUG, le code peut apparaître dans la réponse API (pratique en local).
    En production (DEBUG=False), le code n'est jamais renvoyé : uniquement dans l'e-mail.
    """
    return bool(getattr(settings, "DEBUG", False))


def reply_to_list():
    reply = (getattr(settings, "EMAIL_REPLY_TO", "") or "").strip()
    return [reply] if reply else None


def send_templated_email(to_email, subject, template_base, context=None, fail_silently=True):
    """
    Envoie un e-mail texte + HTML à partir de templates accounts/emails/<base>.txt|.html.
    Retourne True si l'envoi a réussi (au moins une destinataire acceptée).
    """
    if not to_email:
        return False

    ctx = {**brand_context(), **(context or {})}
    text_body = render_to_string(f"accounts/emails/{template_base}.txt", ctx)
    html_body = render_to_string(f"accounts/emails/{template_base}.html", ctx)

    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=from_email(),
        to=[to_email],
        reply_to=reply_to_list(),
    )
    message.attach_alternative(html_body, "text/html")

    try:
        sent = message.send(fail_silently=False)
        if not sent:
            logger.warning("E-mail non envoyé à %s (sujet=%s)", to_email, subject)
            return False
        return True
    except Exception:
        logger.exception("Échec d'envoi d'e-mail à %s (sujet=%s)", to_email, subject)
        if not fail_silently:
            raise
        return False
