from django.conf import settings
from django.db import models


class PlanAbonnement(models.Model):
    """Formule Premium vendue en ligne (prix fixé par le super administrateur)."""

    CIBLE_CHOICES = [
        ('client', 'Client'),
        ('fournisseur', 'Fournisseur'),
    ]

    cible = models.CharField(max_length=20, choices=CIBLE_CHOICES, verbose_name='Pour')
    nom = models.CharField(max_length=100, verbose_name='Nom')
    description = models.TextField(blank=True, verbose_name='Description')
    prix = models.PositiveIntegerField(default=0, verbose_name='Prix (FCFA)')
    duree_mois = models.PositiveSmallIntegerField(default=12, verbose_name='Durée (mois)')
    actif = models.BooleanField(default=False, verbose_name='En vente')
    ordre = models.PositiveSmallIntegerField(default=0, verbose_name='Ordre')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Formule d'abonnement"
        verbose_name_plural = "Formules d'abonnement"
        ordering = ['cible', 'ordre', 'prix']

    def __str__(self):
        return f'{self.nom} ({self.get_cible_display()}) · {self.prix} FCFA'


class Paiement(models.Model):
    """Paiement d'une formule Premium par mobile money."""

    STATUT_EN_ATTENTE = 'en_attente'
    STATUT_REUSSI = 'reussi'
    STATUT_ECHOUE = 'echoue'
    STATUT_A_VERIFIER = 'a_verifier'
    STATUT_CHOICES = [
        (STATUT_EN_ATTENTE, 'En attente'),
        (STATUT_REUSSI, 'Réussi'),
        (STATUT_ECHOUE, 'Échoué'),
        (STATUT_A_VERIFIER, 'À vérifier'),
    ]

    MOYEN_CHOICES = [
        ('orange_money', 'Orange Money'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='paiements',
        verbose_name='Utilisateur',
    )
    plan = models.ForeignKey(
        PlanAbonnement,
        on_delete=models.PROTECT,
        related_name='paiements',
        verbose_name='Formule',
    )
    reference = models.CharField(max_length=40, unique=True, verbose_name='Référence')
    moyen = models.CharField(max_length=30, choices=MOYEN_CHOICES, default='orange_money')
    montant = models.PositiveIntegerField(verbose_name='Montant (FCFA)')
    duree_mois = models.PositiveSmallIntegerField(verbose_name='Durée (mois)')
    telephone = models.CharField(max_length=20, verbose_name='Numéro payeur')
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES, default=STATUT_EN_ATTENTE, verbose_name='Statut'
    )
    operateur_transaction_id = models.CharField(
        max_length=100, blank=True, verbose_name='ID transaction opérateur'
    )
    operateur_message = models.TextField(blank=True, verbose_name='Réponse opérateur')
    periode_debut = models.DateField(null=True, blank=True, verbose_name='Début période')
    periode_fin = models.DateField(null=True, blank=True, verbose_name='Fin période')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Paiement'
        verbose_name_plural = 'Paiements'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.reference} · {self.montant} FCFA · {self.get_statut_display()}'
