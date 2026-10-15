"""Types de service et précisions d'une catégorie, tels que saisis par le super admin.

Le format renvoyé (key, label, type, options, placeholder, help, required) est celui
que le web et le mobile affichent déjà.
"""
from .besoin_fields import LEGACY_LABELS
from .models import ChampCategorie
from .taxonomy import normalize_text

BESOIN = ChampCategorie.CIBLE_BESOIN
PRESTATION = ChampCategorie.CIBLE_PRESTATION


def _country_context():
    try:
        from transport_platform.country import get_country, get_primary_cities

        cities = [c.get("name") for c in get_primary_cities() if c.get("name")]
        payments = get_country().get("payment_methods") or []
    except Exception:
        cities, payments = [], []
    mobile = [p for p in payments if p.lower() not in {"virement", "espèces", "especes"}]
    return {
        "ville1": cities[0] if cities else "la ville",
        "ville2": cities[1] if len(cities) > 1 else "une autre ville",
        "mobile_money": ", ".join(mobile) if mobile else "Mobile Money",
    }


def _localize(text, ctx):
    if not text:
        return text
    try:
        return text.format(**ctx)
    except (KeyError, IndexError, ValueError):
        return text


def _all_champs(categorie):
    # Profite d'un prefetch_related("champs") quand la vue l'a fait.
    return sorted(categorie.champs.all(), key=lambda c: (c.ordre, c.id))


def active_champs(categorie, cible):
    if categorie is None:
        return []
    return [c for c in _all_champs(categorie) if c.cible == cible and c.est_active]


def serialize_champ(champ, ctx=None):
    ctx = ctx if ctx is not None else _country_context()
    item = {
        "key": champ.cle,
        "label": _localize(champ.libelle, ctx),
        "type": champ.type_champ,
        "required": bool(champ.obligatoire),
    }
    options = [o for o in (champ.options or []) if str(o).strip()]
    if champ.type_champ == ChampCategorie.TYPE_CHOIX and options:
        item["options"] = options
    if champ.exemple:
        item["placeholder"] = _localize(champ.exemple, ctx)
    if champ.aide:
        item["help"] = _localize(champ.aide, ctx)
    return item


def fields_for(categorie, cible):
    ctx = _country_context()
    return [serialize_champ(c, ctx) for c in active_champs(categorie, cible)]


def required_keys(categorie, cible):
    return [c.cle for c in active_champs(categorie, cible) if c.obligatoire]


def active_service_types(categorie):
    if categorie is None:
        return []
    subs = [s for s in categorie.sous_categories.all() if s.est_active]
    return sorted(subs, key=lambda s: (s.ordre, normalize_text(s.nom)))


def service_type_names(categorie):
    return [s.nom for s in active_service_types(categorie)]


def find_service_type(categorie, value):
    """Sous-catégorie active dont le nom correspond (casse et accents ignorés), sinon None."""
    wanted = normalize_text(value)
    if not wanted:
        return None
    for sub in active_service_types(categorie):
        if normalize_text(sub.nom) == wanted:
            return sub
    return None


def label_for(categorie, cible, key):
    """Libellé d'une réponse enregistrée, même si la question a été désactivée ou déplacée."""
    if categorie is not None:
        champs = _all_champs(categorie)
        for champ in champs:
            if champ.cle == key and champ.cible == cible:
                return _localize(champ.libelle, _country_context())
        for champ in champs:
            if champ.cle == key:
                return _localize(champ.libelle, _country_context())
    if key in LEGACY_LABELS:
        return LEGACY_LABELS[key]
    other = ChampCategorie.objects.filter(cible=cible, cle=key).only("libelle").first()
    if other is not None:
        return _localize(other.libelle, _country_context())
    return str(key).replace("_", " ").strip().capitalize()
