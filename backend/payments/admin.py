from django.contrib import admin, messages

from .models import Paiement, PlanAbonnement
from .services import activate_subscription


@admin.register(PlanAbonnement)
class PlanAbonnementAdmin(admin.ModelAdmin):
    list_display = ['nom', 'cible', 'prix', 'duree_mois', 'actif', 'ordre']
    list_filter = ['cible', 'actif']


@admin.register(Paiement)
class PaiementAdmin(admin.ModelAdmin):
    list_display = [
        'reference', 'user', 'plan', 'montant', 'telephone', 'statut',
        'operateur_transaction_id', 'periode_fin', 'created_at',
    ]
    list_filter = ['statut', 'moyen', 'plan__cible']
    search_fields = ['reference', 'user__email', 'telephone', 'operateur_transaction_id']
    readonly_fields = [f.name for f in Paiement._meta.fields]
    actions = ['valider_et_activer', 'marquer_echoue']

    def has_add_permission(self, request):
        return False

    @admin.action(description="Valider (débit confirmé chez Orange) et activer le Premium")
    def valider_et_activer(self, request, queryset):
        count = 0
        for paiement in queryset.exclude(statut=Paiement.STATUT_REUSSI):
            activate_subscription(paiement)
            count += 1
        self.message_user(request, f'{count} paiement(s) validé(s).', messages.SUCCESS)

    @admin.action(description="Marquer comme échoué (aucun débit chez Orange)")
    def marquer_echoue(self, request, queryset):
        count = queryset.filter(
            statut__in=[Paiement.STATUT_EN_ATTENTE, Paiement.STATUT_A_VERIFIER]
        ).update(statut=Paiement.STATUT_ECHOUE)
        self.message_user(request, f'{count} paiement(s) marqué(s) échoué(s).', messages.SUCCESS)
