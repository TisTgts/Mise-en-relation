"""
Client Orange Money Burkina (paiement marchand avec code OTP).

Le payeur génère un code OTP depuis son téléphone (menu USSD Orange Money),
puis la plateforme envoie ce code avec le montant à l'API marchande d'Orange.
La réponse est synchrone : statut 200 = paiement débité.
"""

from __future__ import annotations

import logging
import re
import ssl
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from xml.sax.saxutils import escape

from django.conf import settings

logger = logging.getLogger(__name__)

SIMULATION_FAIL_OTP = "000000"


class OrangeMoneyNotConfigured(Exception):
    pass


@dataclass
class OrangeMoneyResult:
    #: True = débité, False = refusé, None = issue inconnue (à vérifier chez Orange)
    ok: bool | None
    transaction_id: str = ""
    message: str = ""


def backend_name() -> str:
    return (getattr(settings, "ORANGE_MONEY_BACKEND", "simulation") or "simulation").lower()


def is_simulation() -> bool:
    return backend_name() != "live"


def otp_ussd_code(amount: int) -> str:
    template = getattr(settings, "ORANGE_MONEY_OTP_USSD", "*144*4*6*{montant}#")
    return template.replace("{montant}", str(amount))


def pay(customer_msisdn: str, amount: int, otp: str, reference: str) -> OrangeMoneyResult:
    if is_simulation():
        return _pay_simulation(otp)
    return _pay_live(customer_msisdn, amount, otp, reference)


def _pay_simulation(otp: str) -> OrangeMoneyResult:
    allowed = getattr(settings, "DEBUG", False) or getattr(
        settings, "ORANGE_MONEY_ALLOW_SIMULATION", False
    )
    if not allowed:
        raise OrangeMoneyNotConfigured(
            "Le paiement Orange Money n'est pas encore configuré sur ce serveur."
        )
    if otp == SIMULATION_FAIL_OTP:
        return OrangeMoneyResult(ok=False, message="Simulation : code OTP refusé.")
    return OrangeMoneyResult(
        ok=True,
        transaction_id=f"SIM-{uuid.uuid4().hex[:12].upper()}",
        message="Simulation : paiement accepté.",
    )


def _tag(body: str, name: str) -> str:
    match = re.search(rf"<{name}>(.*?)</{name}>", body, re.IGNORECASE | re.DOTALL)
    return match.group(1).strip() if match else ""


def _pay_live(customer_msisdn: str, amount: int, otp: str, reference: str) -> OrangeMoneyResult:
    url = getattr(settings, "ORANGE_MONEY_API_URL", "")
    username = getattr(settings, "ORANGE_MONEY_API_USERNAME", "")
    password = getattr(settings, "ORANGE_MONEY_API_PASSWORD", "")
    merchant = getattr(settings, "ORANGE_MONEY_MERCHANT_MSISDN", "")
    if not all([url, username, password, merchant]):
        raise OrangeMoneyNotConfigured(
            "Le paiement Orange Money n'est pas encore configuré sur ce serveur."
        )

    fields = {
        "TYPE": "OMPREQ",
        "customer_msisdn": customer_msisdn,
        "merchant_msisdn": merchant,
        "api_username": username,
        "api_password": password,
        "amount": str(amount),
        "PROVIDER": "101",
        "PROVIDER2": "101",
        "PAYID": "12",
        "PAYID2": "12",
        "otp": otp,
        "reference_number": reference,
        "ext_txn_id": reference,
    }
    xml = '<?xml version="1.0" encoding="UTF-8"?><COMMAND>' + "".join(
        f"<{k}>{escape(v)}</{k}>" for k, v in fields.items()
    ) + "</COMMAND>"

    request = urllib.request.Request(
        url,
        data=xml.encode("utf-8"),
        headers={"Content-Type": "application/xml"},
        method="POST",
    )
    context = None
    if not getattr(settings, "ORANGE_MONEY_VERIFY_SSL", True):
        context = ssl._create_unverified_context()

    timeout = getattr(settings, "ORANGE_MONEY_TIMEOUT", 45)
    try:
        with urllib.request.urlopen(request, timeout=timeout, context=context) as response:
            body = response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        logger.error("Orange Money HTTP %s (ref=%s) : %s", exc.code, reference, body[:500])
        if exc.code >= 500:
            return OrangeMoneyResult(ok=None, message=f"Erreur serveur Orange ({exc.code}).")
    except Exception:
        logger.exception("Orange Money injoignable (ref=%s)", reference)
        return OrangeMoneyResult(ok=None, message="Pas de réponse d'Orange Money.")

    status = _tag(body, "status")
    message = _tag(body, "message")
    transaction_id = _tag(body, "transID")
    if status == "200":
        return OrangeMoneyResult(ok=True, transaction_id=transaction_id, message=message)
    if not status:
        logger.error("Réponse Orange Money illisible (ref=%s) : %s", reference, body[:500])
        return OrangeMoneyResult(ok=None, message="Réponse d'Orange Money illisible.")
    logger.warning("Orange Money refusé (ref=%s) : %s %s", reference, status, message)
    return OrangeMoneyResult(ok=False, transaction_id=transaction_id, message=message or status)
