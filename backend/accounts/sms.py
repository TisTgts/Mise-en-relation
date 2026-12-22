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
from django.utils import timezone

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


GSM7_CHARS = set(
    "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?"
    "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
)
GSM7_EXTENDED = set("^{}\\[~]|€\f")


def count_segments(message: str) -> int:
    """Nombre de SMS facturés pour un message (GSM-7 : 160/153, sinon UCS-2 : 70/67)."""
    if all(c in GSM7_CHARS or c in GSM7_EXTENDED for c in message):
        length = sum(2 if c in GSM7_EXTENDED else 1 for c in message)
        single, multi = 160, 153
    else:
        length = len(message)
        single, multi = 70, 67
    if length <= single:
        return 1
    return -(-length // multi)


def sms_backend() -> str:
    return (getattr(settings, "SMS_BACKEND", "console") or "console").lower()


def send_sms(to: str, message: str, purpose: str = "autre", user=None) -> bool:
    """Envoie un SMS au numéro E.164. Retourne True si le fournisseur l'a accepté."""
    backend = sms_backend()
    error = ""
    if backend == "orange":
        ok, error = _send_orange(to, message)
    elif backend == "console":
        print(f"[SMS console] à {to} : {message}", flush=True)
        ok = True
    else:
        logger.error("SMS_BACKEND inconnu : %s", backend)
        ok, error = False, f"SMS_BACKEND inconnu : {backend}"
    _log_sms(to, message, purpose, user, backend, ok, error)
    return ok


def _log_sms(to, message, purpose, user, backend, ok, error):
    from .models import SmsLog

    try:
        SmsLog.objects.create(
            user=user if getattr(user, "pk", None) else None,
            telephone=mask_phone(to)[:24],
            purpose=purpose,
            backend=backend[:20],
            segments=count_segments(message),
            success=ok,
            error=(error or "")[:255],
        )
    except Exception:
        logger.exception("Impossible de journaliser le SMS")


def _http_json(url: str, data: bytes | None, headers: dict, method: str = "POST") -> dict | list:
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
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


def _send_orange(to: str, message: str) -> tuple[bool, str]:
    sender = getattr(settings, "ORANGE_SMS_SENDER_ADDRESS", "")
    if not sender:
        logger.error("ORANGE_SMS_SENDER_ADDRESS manquant (ex. tel:+2260000).")
        return False, "ORANGE_SMS_SENDER_ADDRESS manquant"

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
            return True, ""
        except urllib.error.HTTPError as exc:
            if exc.code == 401 and attempt == 0:
                continue
            detail = exc.read().decode("utf-8", "replace")[:500]
            logger.error("Orange SMS refusé (%s) pour %s : %s", exc.code, to, detail)
            return False, f"HTTP {exc.code} : {detail}"
        except Exception as exc:
            logger.exception("Échec d'envoi SMS Orange à %s", to)
            return False, str(exc)
    return False, "Échec d'authentification Orange"


ORANGE_ADMIN_URL = "https://api.orange.com/sms/admin/v1/{resource}"
ORANGE_BALANCE_CACHE_KEY = "sms:orange:balance"
ORANGE_BALANCE_TTL = 300


def _orange_admin_get(resource: str):
    url = ORANGE_ADMIN_URL.format(resource=resource)
    for attempt in range(2):
        token = _orange_token(force_refresh=attempt > 0)
        try:
            return _http_json(
                url, None, {"Authorization": f"Bearer {token}", "Accept": "application/json"}, "GET"
            )
        except urllib.error.HTTPError as exc:
            if exc.code == 401 and attempt == 0:
                continue
            raise
    return None


def _to_int(value) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return 0


def _parse_contracts(data) -> list[dict]:
    """Accepte le format actuel (liste) et l'ancien (partnerContracts)."""
    items = []
    if isinstance(data, dict):
        for contract in (data.get("partnerContracts") or {}).get("contracts") or []:
            for sc in contract.get("serviceContracts") or []:
                items.append({**sc, "offerName": sc.get("service") or contract.get("service")})
    elif isinstance(data, list):
        items = data
    return [
        {
            "country": item.get("country", ""),
            "offer": item.get("offerName") or item.get("service") or "",
            "available_units": _to_int(item.get("availableUnits")),
            "status": item.get("status") or "",
            "expires_at": item.get("expirationDate") or item.get("expires") or None,
        }
        for item in items
        if isinstance(item, dict)
    ]


def _parse_statistics(data) -> list[dict]:
    rows = []
    if isinstance(data, dict):
        for stat in (data.get("partnerStatistics") or {}).get("statistics") or []:
            for service_stat in stat.get("serviceStatistics") or []:
                for country_stat in service_stat.get("countryStatistics") or []:
                    rows.append({**country_stat, "country": service_stat.get("country", "")})
    elif isinstance(data, list):
        rows = data
    return [
        {
            "country": row.get("country", ""),
            "application_id": row.get("applicationId", ""),
            "usage": _to_int(row.get("usage")),
        }
        for row in rows
        if isinstance(row, dict)
    ]


def _parse_purchases(data) -> list[dict]:
    rows = (data.get("purchaseOrders") or []) if isinstance(data, dict) else (data or [])
    purchases = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        execution = row.get("orderExecutioninformation") or row.get("orderExecutionInformation") or {}
        purchases.append({
            "date": execution.get("date") or row.get("creationDate") or None,
            "bundle": row.get("bundleDescription") or row.get("bundleId") or "",
            "country": execution.get("country") or row.get("country") or "",
            "amount": execution.get("amount") if execution else row.get("price"),
            "currency": execution.get("currency") or row.get("currency") or "",
        })
    purchases.sort(key=lambda p: p["date"] or "", reverse=True)
    return purchases


def orange_balance(force_refresh: bool = False) -> dict:
    """Solde, consommation et achats du compte SMS Orange (mis en cache 5 min)."""
    if not force_refresh:
        cached = cache.get(ORANGE_BALANCE_CACHE_KEY)
        if cached:
            return cached

    result = {"ok": False, "contracts": [], "usage": [], "purchases": [], "error": ""}
    try:
        result["contracts"] = _parse_contracts(_orange_admin_get("contracts"))
        result["ok"] = True
        for key, resource, parser in (
            ("usage", "statistics", _parse_statistics),
            ("purchases", "purchaseorders", _parse_purchases),
        ):
            try:
                result[key] = parser(_orange_admin_get(resource))
            except Exception:
                logger.exception("Lecture Orange SMS %s impossible", resource)
    except urllib.error.HTTPError as exc:
        result["error"] = f"Orange a répondu HTTP {exc.code}."
    except Exception as exc:
        result["error"] = str(exc)[:200] or "Orange injoignable."

    result["available_units"] = sum(c["available_units"] for c in result["contracts"])
    result["used_units"] = sum(u["usage"] for u in result["usage"])
    result["fetched_at"] = timezone.now().isoformat()
    if result["ok"]:
        cache.set(ORANGE_BALANCE_CACHE_KEY, result, ORANGE_BALANCE_TTL)
    return result
