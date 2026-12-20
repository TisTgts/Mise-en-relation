"""Envoi de SMS transactionnels (console en local, API Orange en production)."""

from __future__ import annotations

import base64
import json
import logging
import re
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache

from transport_platform.country import get_country

logger = logging.getLogger(__name__)

ORANGE_TOKEN_URL = "https://api.orange.com/oauth/v3/token"
ORANGE_SMS_URL = "https://api.orange.com/smsmessaging/v1/outbound/{sender}/requests"
ORANGE_TOKEN_CACHE_KEY = "sms:orange:access_token"


def default_phone_prefix() -> str:
    prefix = getattr(settings, "SMS_DEFAULT_PHONE_PREFIX", "") or get_country().get(
        "phone_prefix", ""
    )
    return "+" + re.sub(r"\D", "", prefix or "")


def normalize_phone(raw: str) -> str:
    """
    Retourne le numéro au format E.164 (+22890123456) ou "" s'il est invalide.
    Un numéro local (sans indicatif) reçoit l'indicatif du pays actif.
    """
    value = (raw or "").strip()
    if not value:
        return ""
    if value.startswith("00"):
        value = "+" + value[2:]
    digits = re.sub(r"\D", "", value)
    if value.startswith("+"):
        number = "+" + digits
    else:
        prefix = default_phone_prefix()
        if len(prefix) <= 1:
            return ""
        number = prefix + digits.lstrip("0")
    if not 9 <= len(number) - 1 <= 15:
        return ""
    return number


def mask_phone(number: str) -> str:
    if len(number) <= 6:
        return number
    return f"{number[:4]} •• •• {number[-2:]}"


def send_sms(to: str, message: str) -> bool:
    """Envoie un SMS au numéro E.164. Retourne True si le fournisseur l'a accepté."""
    backend = (getattr(settings, "SMS_BACKEND", "console") or "console").lower()
    if backend == "orange":
        return _send_orange(to, message)
    if backend == "console":
        print(f"[SMS console] à {to} : {message}", flush=True)
        return True
    logger.error("SMS_BACKEND inconnu : %s", backend)
    return False


def _http_json(url: str, data: bytes, headers: dict) -> dict:
    request = urllib.request.Request(url, data=data, headers=headers, method="POST")
    timeout = getattr(settings, "SMS_TIMEOUT", 15)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read().decode("utf-8") or "{}"
    return json.loads(body)


def _orange_token(force_refresh: bool = False) -> str:
    if not force_refresh:
        token = cache.get(ORANGE_TOKEN_CACHE_KEY)
        if token:
            return token

    client_id = getattr(settings, "ORANGE_SMS_CLIENT_ID", "")
    client_secret = getattr(settings, "ORANGE_SMS_CLIENT_SECRET", "")
    if not client_id or not client_secret:
        raise RuntimeError("ORANGE_SMS_CLIENT_ID / ORANGE_SMS_CLIENT_SECRET manquants.")

    basic = base64.b64encode(f"{client_id}:{client_secret}".encode()).decode()
    data = _http_json(
        ORANGE_TOKEN_URL,
        b"grant_type=client_credentials",
        {
            "Authorization": f"Basic {basic}",
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
    )
    token = data["access_token"]
    ttl = max(int(data.get("expires_in", 3600)) - 120, 60)
    cache.set(ORANGE_TOKEN_CACHE_KEY, token, ttl)
    return token


def _send_orange(to: str, message: str) -> bool:
    sender = getattr(settings, "ORANGE_SMS_SENDER_ADDRESS", "")
    if not sender:
        logger.error("ORANGE_SMS_SENDER_ADDRESS manquant (ex. tel:+2260000).")
        return False

    outbound = {
        "address": f"tel:{to}",
        "senderAddress": sender,
        "outboundSMSTextMessage": {"message": message},
    }
    sender_name = getattr(settings, "ORANGE_SMS_SENDER_NAME", "")
    if sender_name:
        outbound["senderName"] = sender_name
    body = json.dumps({"outboundSMSMessageRequest": outbound}).encode()
    url = ORANGE_SMS_URL.format(sender=urllib.parse.quote(sender, safe=""))

    for attempt in range(2):
        try:
            token = _orange_token(force_refresh=attempt > 0)
            _http_json(
                url,
                body,
                {
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
            )
            return True
        except urllib.error.HTTPError as exc:
            if exc.code == 401 and attempt == 0:
                continue
            detail = exc.read().decode("utf-8", "replace")[:500]
            logger.error("Orange SMS refusé (%s) pour %s : %s", exc.code, to, detail)
            return False
        except Exception:
            logger.exception("Échec d'envoi SMS Orange à %s", to)
            return False
    return False
