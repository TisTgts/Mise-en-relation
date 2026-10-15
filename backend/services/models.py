from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()

class CategorieService(models.Model):
    """Catégorie de services"""
    nom = models.CharField(max_length=100, verbose_name="Nom de la catégorie")
    description = models.TextField(blank=True, verbose_name="Description")
    est_active = models.BooleanField(default=True, verbose_name="Active")
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = "Catégorie de service"
        verbose_name_plural = "Catégories de services"
        ordering = ['nom']
    
    def __str__(self):
        return self.nom

    def save(self, *args, **kwargs):
        # Une catégorie neuve reçoit ses types et questions par défaut (modèle connu
        # ou questions fournisseur génériques) ; le super admin les ajuste ensuite.
        created = self._state.adding
        super().save(*args, **kwargs)
        if created:
            from .category_defaults import apply_category_defaults

            apply_category_defaults(self, SousCategorieService, ChampCategorie)

# Alias pour compatibilité
ServiceCategory = CategorieService


class SousCategorieService(models.Model):
    """Sous-catégorie rattachée à une catégorie principale."""

    categorie = models.ForeignKey(
        CategorieService,
        on_delete=models.CASCADE,
        related_name='sous_categories',
        verbose_name="Catégorie principale"
    )
    nom = models.CharField(max_length=100, verbose_name="Nom de la sous-catégorie")
    description = models.TextField(blank=True, verbose_name="Description")
    est_active = models.BooleanField(default=True, verbose_name="Active")
    ordre = models.PositiveIntegerField(default=0, verbose_name="Ordre d'affichage")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Sous-catégorie de service"
        verbose_name_plural = "Sous-catégories de services"
        ordering = ['categorie__nom', 'ordre', 'nom']
        unique_together = [('categorie', 'nom')]

    def __str__(self):
        return f"{self.categorie.nom} > {self.nom}"


class ChampCategorie(models.Model):
    """Précision demandée au client (besoin) ou au fournisseur (prestation) pour une catégorie.

    La clé est figée à la création : les réponses déjà enregistrées (Besoin.exigences,
    Prestation.caracteristiques) restent rattachées à leur libellé même s'il change.
    """

    CIBLE_BESOIN = 'besoin'
    CIBLE_PRESTATION = 'prestation'
    CIBLE_CHOICES = [
        (CIBLE_BESOIN, 'Client (besoin)'),
        (CIBLE_PRESTATION, 'Fournisseur (prestation)'),
    ]
    TYPE_TEXTE = 'text'
    TYPE_CHOIX = 'select'
    TYPE_CHOICES = [
        (TYPE_TEXTE, 'Texte libre'),
        (TYPE_CHOIX, 'Liste de choix'),
    ]

    categorie = models.ForeignKey(
        CategorieService,
        on_delete=models.CASCADE,
        related_name='champs',
        verbose_name="Catégorie",
    )
    cible = models.CharField(max_length=20, choices=CIBLE_CHOICES, verbose_name="Posée à")
    cle = models.SlugField(max_length=60, verbose_name="Clé technique")
    libelle = models.CharField(max_length=200, verbose_name="Question")
    type_champ = models.CharField(
        max_length=20, choices=TYPE_CHOICES, default=TYPE_TEXTE, verbose_name="Type de réponse"
    )
    options = models.JSONField(default=list, blank=True, verbose_name="Choix proposés")
    obligatoire = models.BooleanField(default=False, verbose_name="Obligatoire")
    exemple = models.CharField(max_length=255, blank=True, verbose_name="Exemple de réponse")
    aide = models.CharField(max_length=255, blank=True, verbose_name="Aide")
    ordre = models.PositiveIntegerField(default=0, verbose_name="Ordre d'affichage")
    est_active = models.BooleanField(default=True, verbose_name="Active")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Précision de catégorie"
        verbose_name_plural = "Précisions de catégorie"
        ordering = ['categorie__nom', 'cible', 'ordre', 'id']
        unique_together = [('categorie', 'cible', 'cle')]

    def __str__(self):
        return f"{self.categorie.nom} · {self.get_cible_display()} · {self.libelle}"

class Prestation(models.Model):
    """Prestation de service proposée par un fournisseur (offreur de services)."""
    
    STATUT_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('en_cours', 'En cours'),
        ('terminee', 'Terminée'),
        ('annulee', 'Annulée'),
    ]
    
    MODE_TARIFICATION_CHOICES = [
        ('fixe', 'Tarif fixe'),
        ('horaire', 'Tarif horaire'),
        ('forfait', 'Forfait'),
        ('devis', 'Sur devis'),
    ]
    
    fournisseur = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='prestations',
        verbose_name="Fournisseur"
    )
    categorie = models.ForeignKey(
        CategorieService, 
        on_delete=models.SET_NULL, 
        null=True,
        related_name='prestations',
        verbose_name="Catégorie"
    )
    sous_categorie = models.ForeignKey(
        SousCategorieService,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='prestations',
        verbose_name="Sous-catégorie"
    )
    intitule = models.CharField(max_length=200, verbose_name="Intitulé de la prestation")
    description = models.TextField(verbose_name="Description détaillée")
    type_prestation = models.CharField(max_length=100, verbose_name="Type de prestation")
    caracteristiques = models.JSONField(default=dict, verbose_name="Caractéristiques techniques")
    zones_intervention = models.JSONField(default=list, verbose_name="Zones d'intervention")
    disponibilite_debut = models.DateTimeField(verbose_name="Début de disponibilité", null=True, blank=True)
    disponibilite_fin = models.DateTimeField(verbose_name="Fin de disponibilité", null=True, blank=True)
    mode_tarification = models.CharField(
        max_length=50, 
        choices=MODE_TARIFICATION_CHOICES,
        default='fixe',
        verbose_name="Mode de tarification"
    )
    tarif_min = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        null=True, 
        blank=True,
        verbose_name="Tarif minimum"
    )
    tarif_max = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        null=True, 
        blank=True,
        verbose_name="Tarif maximum"
    )
    statut = models.CharField(
        max_length=20, 
        choices=STATUT_CHOICES, 
        default='active',
        verbose_name="Statut"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = "Prestation de service"
        verbose_name_plural = "Prestations de services"
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.intitule} - {self.fournisseur.username}"
    
    # Propriétés pour compatibilité
    @property
    def title(self):
        return self.intitule
    
    @property
    def provider(self):
        return self.fournisseur
    
    @property
    def category(self):
        if self.categorie:
            return self.categorie
        if self.sous_categorie:
            return self.sous_categorie.categorie
        return None
    
    @property
    def service_type(self):
        return self.type_prestation
    
    @property
    def specifications(self):
        return self.caracteristiques
    
    @property
    def service_areas(self):
        return self.zones_intervention
    
    @property
    def availability_start(self):
        return self.disponibilite_debut
    
    @property
    def availability_end(self):
        return self.disponibilite_fin
    
    @property
    def pricing_model(self):
        return self.mode_tarification
    
    @property
    def price_range_min(self):
        return self.tarif_min
    
    @property
    def price_range_max(self):
        return self.tarif_max
    
    @property
    def status(self):
        return self.statut

# Alias pour compatibilité
ServiceOffer = Prestation

class Besoin(models.Model):
    """Besoin de service exprimé par un client."""
    
    URGENCE_CHOICES = [
        ('basse', 'Basse'),
        ('normale', 'Normale'),
        ('haute', 'Haute'),
        ('urgente', 'Urgente'),
    ]
    
    STATUT_CHOICES = [
        ('ouverte', 'Ouverte'),
        ('en_cours', 'En cours'),
        ('pourvue', 'Pourvue'),
        ('annulee', 'Annulée'),
    ]
    MODE_BUDGET_CHOICES = [
        ('budget_fixe', 'Budget fixe'),
        ('sur_devis', 'Sur devis'),
    ]
    
    client = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='besoins',
        verbose_name="Client"
    )
    categorie = models.ForeignKey(
        CategorieService, 
        on_delete=models.SET_NULL, 
        null=True,
        related_name='besoins',
        verbose_name="Catégorie"
    )
    sous_categorie = models.ForeignKey(
        SousCategorieService,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='besoins',
        verbose_name="Sous-catégorie"
    )
    intitule = models.CharField(max_length=200, verbose_name="Intitulé du besoin")
    description = models.TextField(verbose_name="Description du besoin")
    type_service = models.CharField(max_length=100, verbose_name="Type de service recherché")
    exigences = models.JSONField(default=dict, verbose_name="Exigences spécifiques")
    lieu_intervention = models.CharField(max_length=200, verbose_name="Lieu d'intervention")
    date_souhaitee = models.DateTimeField(verbose_name="Date souhaitée", null=True, blank=True)
    date_limite = models.DateTimeField(verbose_name="Date limite", null=True, blank=True)
    urgence = models.CharField(
        max_length=20, 
        choices=URGENCE_CHOICES,
        default='normale',
        verbose_name="Niveau d'urgence"
    )
    budget = models.DecimalField(
        max_digits=10, 
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="Budget"
    )
    mode_budget = models.CharField(
        max_length=20,
        choices=MODE_BUDGET_CHOICES,
        default='budget_fixe',
        verbose_name="Mode budget"
    )
    flexible = models.BooleanField(default=False, verbose_name="Flexible")
    statut = models.CharField(
        max_length=20, 
        choices=STATUT_CHOICES, 
        default='ouverte',
        verbose_name="Statut"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = "Besoin de service"
        verbose_name_plural = "Besoins de services"
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.intitule} - {self.client.username}"
    
    # Propriétés pour compatibilité
    @property
    def title(self):
        return self.intitule
    
    @property
    def category(self):
        if self.categorie:
            return self.categorie
        if self.sous_categorie:
            return self.sous_categorie.categorie
        return None
    
    @property
    def service_type(self):
        return self.type_service
    
    @property
    def requirements(self):
        return self.exigences
    
    @property
    def service_location(self):
        return self.lieu_intervention
    
    @property
    def preferred_date(self):
        return self.date_souhaitee
    
    @property
    def deadline(self):
        return self.date_limite
    
    @property
    def is_flexible(self):
        return self.flexible
    
    @property
    def status(self):
        return self.statut

# Alias pour compatibilité
ServiceNeed = Besoin
Demande = Besoin

class TransactionService(models.Model):
    """Transaction entre une prestation et un besoin"""
    
    STATUT_CHOICES = [
        ('en_attente', 'En attente'),
        ('acceptee', 'Acceptée'),
        ('en_cours', 'En cours'),
        ('terminee', 'Terminée'),
        ('annulee', 'Annulée'),
    ]
    DEVIS_STATUT_CHOICES = [
        ('non_requis', 'Non requis'),
        ('a_proposer', 'À proposer'),
        ('en_attente_client', 'En attente client'),
        ('accepte_client', 'Accepté par le client'),
        ('rejete_client', 'Rejeté par le client'),
    ]
    
    prestation = models.ForeignKey(
        Prestation, 
        on_delete=models.CASCADE, 
        related_name='transactions',
        verbose_name="Prestation"
    )
    besoin = models.ForeignKey(
        Besoin,
        on_delete=models.CASCADE,
        related_name='transactions',
        verbose_name="Besoin"
    )
    fournisseur = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='transactions_comme_fournisseur',
        verbose_name="Fournisseur"
    )
    client = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='transactions_comme_client',
        verbose_name="Client"
    )
    prix_final = models.DecimalField(
        max_digits=10, 
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="Prix final"
    )
    devis_montant_propose = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="Montant devis proposé"
    )
    devis_description = models.TextField(blank=True, verbose_name="Description devis")
    devis_statut = models.CharField(
        max_length=20,
        choices=DEVIS_STATUT_CHOICES,
        default='non_requis',
        verbose_name="Statut devis"
    )
    devis_date_proposition = models.DateTimeField(null=True, blank=True, verbose_name="Date proposition devis")
    devis_date_reponse_client = models.DateTimeField(null=True, blank=True, verbose_name="Date réponse client devis")
    devis_propose_par = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transactions_devis_proposes',
        verbose_name="Devis proposé par",
    )
    statut = models.CharField(
        max_length=20, 
        choices=STATUT_CHOICES, 
        default='en_attente',
        verbose_name="Statut"
    )
    debut_confirme = models.BooleanField(default=False, verbose_name="Début confirmé")
    fin_confirmee = models.BooleanField(default=False, verbose_name="Fin confirmée")
    heure_debut = models.DateTimeField(null=True, blank=True, verbose_name="Heure de début")
    heure_fin = models.DateTimeField(null=True, blank=True, verbose_name="Heure de fin")
    travail_fournisseur_termine = models.BooleanField(default=False, verbose_name="Travail fournisseur terminé")
    travail_fournisseur_date = models.DateTimeField(null=True, blank=True, verbose_name="Date travail terminé")
    verification_client_effectuee = models.BooleanField(default=False, verbose_name="Vérification client effectuée")
    verification_client_validee = models.BooleanField(default=False, verbose_name="Vérification client validée")
    verification_client_date = models.DateTimeField(null=True, blank=True, verbose_name="Date vérification client")
    demande_validation_admin = models.BooleanField(default=False, verbose_name="Validation admin demandée")
    demande_validation_admin_date = models.DateTimeField(null=True, blank=True, verbose_name="Date demande validation admin")
    validation_admin_statut = models.CharField(
        max_length=20,
        choices=[
            ('non_requise', 'Non requise'),
            ('en_attente', 'En attente'),
            ('acceptee', 'Acceptée'),
            ('rejetee', 'Rejetée'),
        ],
        default='non_requise',
        verbose_name="Statut validation admin",
    )
    validation_admin_date = models.DateTimeField(null=True, blank=True, verbose_name="Date validation admin")
    validation_admin_par = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transactions_validees_admin',
        verbose_name="Validée par admin",
    )
    notes = models.TextField(blank=True, verbose_name="Notes")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = "Transaction de service"
        verbose_name_plural = "Transactions de services"
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Transaction {self.id} - {self.statut}"
    
    @property
    def final_price(self):
        return self.prix_final
    
    @property
    def status(self):
        return self.statut
    
    @property
    def start_confirmed(self):
        return self.debut_confirme
    
    @property
    def completion_confirmed(self):
        return self.fin_confirmee
    
    @property
    def start_time(self):
        return self.heure_debut
    
    @property
    def completion_time(self):
        return self.heure_fin

# Alias pour compatibilité
ServiceTransaction = TransactionService

class Message(models.Model):
    """Message entre utilisateurs"""
    
    expediteur = models.ForeignKey(
        User, 
        on_delete=models.CASCADE, 
        related_name='messages_envoyes',
        verbose_name="Expéditeur",
        null=True,
        blank=True
    )
    destinataire = models.ForeignKey(
        User, 
        on_delete=models.CASCADE, 
        related_name='messages_recus',
        verbose_name="Destinataire",
        null=True,
        blank=True
    )
    transaction = models.ForeignKey(
        TransactionService, 
        on_delete=models.CASCADE, 
        related_name='messages',
        null=True,
        blank=True,
        verbose_name="Transaction"
    )
    sujet = models.CharField(max_length=200, blank=True, verbose_name="Sujet")
    contenu = models.TextField(default="", verbose_name="Contenu")
    piece_jointe = models.FileField(
        upload_to='workspace_files/%Y/%m/',
        null=True,
        blank=True,
        verbose_name="Pièce jointe"
    )
    lu = models.BooleanField(default=False, verbose_name="Lu")
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = "Message"
        verbose_name_plural = "Messages"
        ordering = ['-created_at']
    
    def __str__(self):
        exp = self.expediteur.username if self.expediteur else '?'
        dest = self.destinataire.username if self.destinataire else '?'
        return f"Message de {exp} à {dest}"
    
    # Propriétés pour compatibilité
    @property
    def sender(self):
        return self.expediteur
    
    @property
    def recipient(self):
        return self.destinataire
    
    @property
    def subject(self):
        return self.sujet
    
    @property
    def content(self):
        return self.contenu

class Avis(models.Model):
    """Avis client sur un fournisseur après collaboration terminée."""

    transaction = models.OneToOneField(
        TransactionService,
        on_delete=models.CASCADE,
        related_name='avis',
        verbose_name='Transaction',
    )
    auteur = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='avis_rediges',
        verbose_name='Auteur',
    )
    fournisseur = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='avis_recus',
        verbose_name='Fournisseur',
    )
    note = models.PositiveSmallIntegerField(verbose_name='Note')
    commentaire = models.TextField(blank=True, verbose_name='Commentaire')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Avis'
        verbose_name_plural = 'Avis'
        ordering = ['-created_at']

    def __str__(self):
        return f'Avis {self.note}/5 — transaction #{self.transaction_id}'
    
    @property
    def is_read(self):
        return self.lu
