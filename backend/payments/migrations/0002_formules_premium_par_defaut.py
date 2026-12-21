from django.db import migrations

FORMULES = [
    {
        'cible': 'client',
        'nom': 'Premium Client (12 mois)',
        'description': 'Lancez vous-même le matching de vos besoins, sans attendre un administrateur.',
    },
    {
        'cible': 'fournisseur',
        'nom': 'Premium Fournisseur (12 mois)',
        'description': 'Vos prestations sont mises en avant dans les résultats de matching.',
    },
]


def creer_formules(apps, schema_editor):
    PlanAbonnement = apps.get_model('payments', 'PlanAbonnement')
    for formule in FORMULES:
        PlanAbonnement.objects.get_or_create(
            cible=formule['cible'],
            duree_mois=12,
            defaults={
                'nom': formule['nom'],
                'description': formule['description'],
                'prix': 0,
                'actif': False,
            },
        )


class Migration(migrations.Migration):

    dependencies = [
        ('payments', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(creer_formules, migrations.RunPython.noop),
    ]
