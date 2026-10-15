from django.db import migrations

from services.category_defaults import apply_category_defaults
from services.taxonomy import normalize_text


def remplir(apps, schema_editor):
    Categorie = apps.get_model("services", "CategorieService")
    SousCategorie = apps.get_model("services", "SousCategorieService")
    Champ = apps.get_model("services", "ChampCategorie")
    Besoin = apps.get_model("services", "Besoin")
    Prestation = apps.get_model("services", "Prestation")

    for categorie in Categorie.objects.all():
        apply_category_defaults(categorie, SousCategorie, Champ)

    types_par_categorie = {}
    for sub in SousCategorie.objects.filter(est_active=True):
        types_par_categorie.setdefault(sub.categorie_id, {})[normalize_text(sub.nom)] = sub

    def rattacher(queryset, champ_type):
        for obj in queryset.filter(sous_categorie__isnull=True, categorie__isnull=False):
            sub = types_par_categorie.get(obj.categorie_id, {}).get(normalize_text(getattr(obj, champ_type)))
            if sub is not None:
                obj.sous_categorie = sub
                obj.save(update_fields=["sous_categorie"])

    rattacher(Besoin.objects.all(), "type_service")
    rattacher(Prestation.objects.all(), "type_prestation")


class Migration(migrations.Migration):

    dependencies = [
        ("services", "0016_champs_categorie"),
    ]

    operations = [
        migrations.RunPython(remplir, migrations.RunPython.noop),
    ]
