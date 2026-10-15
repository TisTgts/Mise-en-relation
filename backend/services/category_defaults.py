"""Remplissage d'une catégorie avec ses types de service et questions par défaut.

Les classes de modèles sont passées en paramètre pour que la fonction serve aussi
dans les migrations (modèles historiques).
"""
from .besoin_fields import default_besoin_config
from .prestation_fields import default_prestation_fields
from .taxonomy import normalize_text


def _champ_kwargs(field, cible, ordre):
    options = list(field.get("options") or [])
    return {
        "cible": cible,
        "cle": field["key"],
        "defaults": {
            "libelle": field["label"],
            "type_champ": "select" if options else "text",
            "options": options,
            "obligatoire": bool(field.get("required")),
            "exemple": field.get("placeholder", ""),
            "aide": field.get("help", ""),
            "ordre": ordre,
        },
    }


def apply_category_defaults(categorie, SousCategorie, Champ):
    """Ajoute ce qui manque (types, questions client et fournisseur) sans rien écraser."""
    config = default_besoin_config(categorie.nom) or {}

    existing = {
        normalize_text(nom): nom
        for nom in SousCategorie.objects.filter(categorie=categorie).values_list("nom", flat=True)
    }
    for ordre, nom in enumerate(config.get("types_service", []), start=1):
        if normalize_text(nom) in existing:
            continue
        SousCategorie.objects.create(categorie=categorie, nom=nom, ordre=ordre)

    for ordre, field in enumerate(config.get("champs", []), start=1):
        Champ.objects.get_or_create(categorie=categorie, **_champ_kwargs(field, "besoin", ordre))

    for ordre, field in enumerate(default_prestation_fields(categorie.nom), start=1):
        Champ.objects.get_or_create(categorie=categorie, **_champ_kwargs(field, "prestation", ordre))
