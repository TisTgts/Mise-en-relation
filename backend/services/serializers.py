from django.utils.text import slugify
from rest_framework import serializers
from .models import (
    Avis,
    Besoin,
    CategorieService,
    ChampCategorie,
    Message,
    Prestation,
    SousCategorieService,
    TransactionService,
)
from .category_config import (
    BESOIN,
    PRESTATION,
    active_service_types,
    fields_for,
    find_service_type,
    label_for,
    required_keys,
    service_type_names,
)
from .prestation_fields import format_caracteristique_value
from .taxonomy import normalize_text, overlap_strength, tokenize


def _provider_profile_tokens(user):
    profile = getattr(user, "profile_fournisseur", None)
    offered = getattr(profile, "types_services_offerts", []) or []
    tokens = set()
    for item in offered:
        tokens.update(tokenize([item]))
    return tokens


def _prestation_tokens(validated_data):
    tokens = set()
    categorie = validated_data.get("categorie")
    sous_categorie = validated_data.get("sous_categorie")
    type_prestation = validated_data.get("type_prestation")

    if categorie is not None:
        tokens.update(tokenize([getattr(categorie, "nom", "")]))
    if sous_categorie is not None:
        tokens.update(tokenize([getattr(sous_categorie, "nom", "")]))
    tokens.update(tokenize([type_prestation]))
    return tokens


def _has_semantic_overlap(provider_tokens, prestation_tokens):
    return overlap_strength(provider_tokens, prestation_tokens) > 0


def _validate_prestation_profile_coherence(user, attrs):
    if getattr(user, "type_utilisateur", None) != "fournisseur":
        return attrs

    provider_tokens = _provider_profile_tokens(user)
    if not provider_tokens:
        raise serializers.ValidationError(
            {
                "type_prestation": (
                    "Complétez d'abord les types de services que vous proposez dans « Mon profil », "
                    "puis revenez ajouter votre prestation."
                )
            }
        )

    prestation_tokens = _prestation_tokens(attrs)
    if not _has_semantic_overlap(provider_tokens, prestation_tokens):
        raise serializers.ValidationError(
            {
                "type_prestation": (
                    "Cette prestation ne correspond pas aux services de votre profil. "
                    "Choisissez un type proche de vos services, ou ajoutez ce service dans « Mon profil »."
                )
            }
        )
    return attrs


def _validate_prestation_dates_tarifs(attrs):
    debut = attrs.get("disponibilite_debut")
    fin = attrs.get("disponibilite_fin")
    if debut and fin and fin < debut:
        raise serializers.ValidationError(
            {"disponibilite_fin": "La date de fin doit être après la date de début de disponibilité."}
        )
    tarif_min = attrs.get("tarif_min")
    tarif_max = attrs.get("tarif_max")
    if tarif_min is not None and tarif_max is not None and tarif_min > tarif_max:
        raise serializers.ValidationError(
            {"tarif_max": "Le prix maximum doit être supérieur ou égal au prix minimum."}
        )
    return attrs


def _missing_answers(categorie, cible, answers):
    missing = []
    for key in required_keys(categorie, cible):
        value = answers.get(key)
        if value is None or (isinstance(value, str) and not normalize_text(value)):
            missing.append(key)
    return missing


def _validate_besoin_category_exigences(attrs):
    categorie = attrs.get("categorie")
    exigences = attrs.get("exigences")
    if categorie is None:
        return attrs

    if exigences is None:
        exigences = {}
    if not isinstance(exigences, dict):
        raise serializers.ValidationError({"exigences": "Le champ exigences doit être un objet JSON."})

    missing = _missing_answers(categorie, BESOIN, exigences)
    if missing:
        raise serializers.ValidationError(
            {
                "exigences": (
                    "Merci de répondre à : "
                    + ", ".join(label_for(categorie, BESOIN, key) for key in missing)
                )
            }
        )
    return attrs


def _validate_prestation_category(attrs):
    """Le type doit venir de la liste du super admin ; on rattache la sous-catégorie."""
    categorie = attrs.get("categorie")
    if categorie is None:
        return attrs
    caracteristiques = attrs.get("caracteristiques")
    if caracteristiques is None:
        caracteristiques = {}
    if not isinstance(caracteristiques, dict):
        raise serializers.ValidationError(
            {"caracteristiques": "Les précisions doivent être un objet JSON."}
        )

    types = service_type_names(categorie)
    if types:
        match = find_service_type(categorie, attrs.get("type_prestation"))
        if match is None:
            raise serializers.ValidationError(
                {
                    "type_prestation": (
                        "Choisissez un service dans la liste de la catégorie « "
                        f"{categorie.nom} » : " + ", ".join(types) + "."
                    )
                }
            )
        attrs["type_prestation"] = match.nom
        attrs["sous_categorie"] = match

    missing = _missing_answers(categorie, PRESTATION, caracteristiques)
    if missing:
        raise serializers.ValidationError(
            {
                "caracteristiques": (
                    "Merci de répondre à : "
                    + ", ".join(label_for(categorie, PRESTATION, key) for key in missing)
                )
            }
        )
    return attrs


def _link_besoin_service_type(attrs, categorie):
    """Type choisi dans la liste → sous-catégorie liée (matching plus précis) ; « Autre » reste libre."""
    if categorie is None or "type_service" not in attrs:
        return attrs
    match = find_service_type(categorie, attrs.get("type_service"))
    if match is not None:
        attrs["type_service"] = match.nom
        attrs["sous_categorie"] = match
    else:
        sub = attrs.get("sous_categorie")
        attrs["sous_categorie"] = sub if sub is not None and sub.categorie_id == categorie.id else None
    return attrs


def _validate_besoin_budget_mode(attrs):
    mode_budget = attrs.get("mode_budget", "budget_fixe")
    budget = attrs.get("budget")
    if mode_budget == "budget_fixe" and budget is None:
        raise serializers.ValidationError(
            {"budget": "Le budget est requis quand le besoin est en mode budget fixe."}
        )
    return attrs


class CategorieServiceSerializer(serializers.ModelSerializer):
    """Serializer pour les catégories de services"""
    sous_categories = serializers.SerializerMethodField()
    champs_specifiques = serializers.SerializerMethodField()
    types_service_suggeres = serializers.SerializerMethodField()
    champs_prestation = serializers.SerializerMethodField()

    def get_sous_categories(self, obj):
        return [{"id": sc.id, "nom": sc.nom} for sc in active_service_types(obj)]

    def get_champs_specifiques(self, obj):
        return fields_for(obj, BESOIN)

    def get_types_service_suggeres(self, obj):
        return service_type_names(obj)

    def get_champs_prestation(self, obj):
        return fields_for(obj, PRESTATION)

    class Meta:
        model = CategorieService
        fields = [
            'id', 'nom', 'description', 'est_active', 'created_at', 'sous_categories',
            'champs_specifiques', 'types_service_suggeres', 'champs_prestation',
        ]
        read_only_fields = ['id', 'created_at']

    def validate_nom(self, value):
        nom = (value or "").strip()
        if not nom:
            raise serializers.ValidationError("Le nom de la catégorie est obligatoire.")
        doublons = CategorieService.objects.all()
        if self.instance is not None:
            doublons = doublons.exclude(pk=self.instance.pk)
        if any(normalize_text(c.nom) == normalize_text(nom) for c in doublons.only("nom")):
            raise serializers.ValidationError("Une catégorie porte déjà ce nom.")
        return nom


class SousCategorieServiceSerializer(serializers.ModelSerializer):
    categorie_nom = serializers.CharField(source='categorie.nom', read_only=True)

    class Meta:
        model = SousCategorieService
        fields = ['id', 'categorie', 'categorie_nom', 'nom', 'description', 'est_active', 'ordre', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate(self, attrs):
        categorie = attrs.get("categorie", getattr(self.instance, "categorie", None))
        nom = (attrs.get("nom", getattr(self.instance, "nom", "")) or "").strip()
        if not nom:
            raise serializers.ValidationError({"nom": "Le nom du type de service est obligatoire."})
        if "nom" in attrs:
            attrs["nom"] = nom
        if categorie is not None:
            autres = SousCategorieService.objects.filter(categorie=categorie)
            if self.instance is not None:
                autres = autres.exclude(pk=self.instance.pk)
            if any(normalize_text(s.nom) == normalize_text(nom) for s in autres.only("nom")):
                raise serializers.ValidationError({"nom": "Ce type de service existe déjà dans cette catégorie."})
        return attrs


class ChampCategorieSerializer(serializers.ModelSerializer):
    """Précision éditée par le super admin. La clé technique est générée puis figée."""

    class Meta:
        model = ChampCategorie
        fields = [
            'id', 'categorie', 'cible', 'cle', 'libelle', 'type_champ', 'options',
            'obligatoire', 'exemple', 'aide', 'ordre', 'est_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'cle', 'created_at', 'updated_at']

    def validate_libelle(self, value):
        libelle = (value or "").strip()
        if not libelle:
            raise serializers.ValidationError("Écrivez la question.")
        return libelle

    def validate_options(self, value):
        if value in (None, ""):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError("Les choix doivent être une liste.")
        cleaned, seen = [], set()
        for option in value:
            text = str(option or "").strip()
            if text and normalize_text(text) not in seen:
                seen.add(normalize_text(text))
                cleaned.append(text[:120])
        return cleaned

    def validate(self, attrs):
        type_champ = attrs.get("type_champ", getattr(self.instance, "type_champ", ChampCategorie.TYPE_TEXTE))
        options = attrs.get("options", getattr(self.instance, "options", []))
        if type_champ == ChampCategorie.TYPE_CHOIX and len(options or []) < 2:
            raise serializers.ValidationError({"options": "Proposez au moins deux choix."})
        if type_champ == ChampCategorie.TYPE_TEXTE and "options" not in attrs:
            attrs["options"] = []
        if self.instance is not None:
            attrs.pop("categorie", None)
            attrs.pop("cible", None)
        return attrs

    def create(self, validated_data):
        categorie = validated_data["categorie"]
        cible = validated_data["cible"]
        base = slugify(validated_data["libelle"]).replace("-", "_")[:50] or "question"
        cle, n = base, 2
        while ChampCategorie.objects.filter(categorie=categorie, cible=cible, cle=cle).exists():
            cle, n = f"{base}_{n}", n + 1
        validated_data["cle"] = cle
        if "ordre" not in validated_data:
            last = (
                ChampCategorie.objects.filter(categorie=categorie, cible=cible)
                .order_by("-ordre")
                .values_list("ordre", flat=True)
                .first()
            )
            validated_data["ordre"] = (last or 0) + 1
        return super().create(validated_data)


class CategorieAdminSerializer(CategorieServiceSerializer):
    """Vue complète pour l'écran super admin : types et précisions, y compris désactivés."""

    types = serializers.SerializerMethodField()
    champs = serializers.SerializerMethodField()
    nb_besoins = serializers.IntegerField(read_only=True, required=False)
    nb_prestations = serializers.IntegerField(read_only=True, required=False)

    def get_types(self, obj):
        subs = sorted(obj.sous_categories.all(), key=lambda s: (s.ordre, normalize_text(s.nom)))
        return SousCategorieServiceSerializer(subs, many=True).data

    def get_champs(self, obj):
        champs = sorted(obj.champs.all(), key=lambda c: (c.cible, c.ordre, c.id))
        return ChampCategorieSerializer(champs, many=True).data

    class Meta(CategorieServiceSerializer.Meta):
        fields = CategorieServiceSerializer.Meta.fields + ['types', 'champs', 'nb_besoins', 'nb_prestations']

class PrestationSerializer(serializers.ModelSerializer):
    """Serializer pour les prestations de services"""
    fournisseur_nom = serializers.CharField(source='fournisseur.username', read_only=True)
    fournisseur_note = serializers.DecimalField(
        source='fournisseur.profile_fournisseur.note_moyenne',
        max_digits=3,
        decimal_places=2,
        read_only=True
    )
    categorie_nom = serializers.CharField(source='categorie.nom', read_only=True)
    sous_categorie_nom = serializers.CharField(source='sous_categorie.nom', read_only=True)
    caracteristiques_detail = serializers.SerializerMethodField()

    def get_caracteristiques_detail(self, obj):
        caracteristiques = obj.caracteristiques if isinstance(obj.caracteristiques, dict) else {}
        return [
            {
                "key": key,
                "label": label_for(obj.categorie, PRESTATION, key),
                "value": format_caracteristique_value(value),
            }
            for key, value in caracteristiques.items()
            if value not in (None, "", [], {})
        ]

    class Meta:
        model = Prestation
        fields = [
            'id', 'fournisseur', 'fournisseur_nom', 'fournisseur_note',
            'categorie', 'categorie_nom', 'sous_categorie', 'sous_categorie_nom', 'intitule', 'description',
            'type_prestation', 'caracteristiques', 'caracteristiques_detail', 'zones_intervention',
            'disponibilite_debut', 'disponibilite_fin', 'mode_tarification',
            'tarif_min', 'tarif_max', 'statut', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

class PrestationCreateSerializer(serializers.ModelSerializer):
    """Serializer pour la création de prestations"""
    
    class Meta:
        model = Prestation
        fields = [
            'id', 'categorie', 'intitule', 'description', 'type_prestation',
            'sous_categorie', 'caracteristiques', 'zones_intervention', 'disponibilite_debut',
            'disponibilite_fin', 'mode_tarification', 'tarif_min', 'tarif_max', 'statut'
        ]
        read_only_fields = ['id', 'statut']

    def validate(self, attrs):
        _validate_prestation_dates_tarifs(attrs)
        _validate_prestation_category(attrs)
        return _validate_prestation_profile_coherence(self.context["request"].user, attrs)
    
    def create(self, validated_data):
        validated_data['fournisseur'] = self.context['request'].user
        return super().create(validated_data)

class PrestationUpdateSerializer(serializers.ModelSerializer):
    """Serializer pour la mise à jour des prestations"""
    
    class Meta:
        model = Prestation
        fields = [
            'categorie', 'intitule', 'description', 'type_prestation',
            'sous_categorie', 'caracteristiques', 'zones_intervention', 'disponibilite_debut',
            'disponibilite_fin', 'mode_tarification', 'tarif_min', 'tarif_max', 'statut'
        ]

    def validate(self, attrs):
        # Ne vérifier la cohérence profil/prestation que si la valeur métier
        # change réellement (et pas seulement parce que le champ est présent dans le payload).
        instance = self.instance
        should_validate_profile = False

        _validate_prestation_dates_tarifs(
            {
                key: attrs.get(key, getattr(instance, key, None))
                for key in ("disponibilite_debut", "disponibilite_fin", "tarif_min", "tarif_max")
            }
        )

        if instance is None:
            should_validate_profile = any(
                key in attrs for key in ("categorie", "sous_categorie", "type_prestation")
            )
        else:
            if "categorie" in attrs and attrs.get("categorie") != instance.categorie:
                should_validate_profile = True
            if "sous_categorie" in attrs and attrs.get("sous_categorie") != instance.sous_categorie:
                should_validate_profile = True
            if "type_prestation" in attrs:
                incoming = (attrs.get("type_prestation") or "").strip()
                current = (instance.type_prestation or "").strip()
                if incoming != current:
                    should_validate_profile = True

        if should_validate_profile:
            merged = {
                "categorie": attrs.get("categorie", instance.categorie if instance else None),
                "sous_categorie": attrs.get("sous_categorie", instance.sous_categorie if instance else None),
                "type_prestation": attrs.get("type_prestation", instance.type_prestation if instance else ""),
            }
            _validate_prestation_profile_coherence(self.context["request"].user, merged)

        # Comme pour les besoins : les prestations créées avant une évolution de la liste
        # restent modifiables tant que la catégorie, le type et les précisions ne bougent pas.
        if instance is None or any(
            key in attrs for key in ("categorie", "type_prestation", "caracteristiques")
        ):
            merged = {
                "categorie": attrs.get("categorie", getattr(instance, "categorie", None)),
                "type_prestation": attrs.get("type_prestation", getattr(instance, "type_prestation", "")),
                "caracteristiques": attrs.get("caracteristiques", getattr(instance, "caracteristiques", {})),
            }
            _validate_prestation_category(merged)
            if "sous_categorie" in merged:
                attrs["sous_categorie"] = merged["sous_categorie"]
                attrs["type_prestation"] = merged["type_prestation"]
        return attrs

class BesoinSerializer(serializers.ModelSerializer):
    """Serializer pour les besoins de services"""
    client_nom = serializers.CharField(source='client.username', read_only=True)
    client_id = serializers.IntegerField(source='client.id', read_only=True)
    client_email = serializers.CharField(source='client.email', read_only=True)
    categorie_nom = serializers.CharField(source='categorie.nom', read_only=True)
    sous_categorie_nom = serializers.CharField(source='sous_categorie.nom', read_only=True)
    exigences_detail = serializers.SerializerMethodField()

    def get_exigences_detail(self, obj):
        exigences = obj.exigences if isinstance(obj.exigences, dict) else {}
        return [
            {"key": key, "label": label_for(obj.categorie, BESOIN, key), "value": value}
            for key, value in exigences.items()
            if value not in (None, "")
        ]

    class Meta:
        model = Besoin
        fields = [
            'id', 'client', 'client_nom', 'client_id', 'client_email',
            'categorie', 'categorie_nom', 'sous_categorie', 'sous_categorie_nom', 'intitule', 'description', 'type_service', 'exigences',
            'exigences_detail',
            'lieu_intervention', 'date_souhaitee', 'date_limite', 'urgence',
            'budget', 'mode_budget', 'flexible', 'statut', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

class BesoinUpdateSerializer(serializers.ModelSerializer):
    """Serializer pour la mise à jour des besoins"""
    
    class Meta:
        model = Besoin
        fields = [
            'categorie', 'intitule', 'description', 'type_service',
            'sous_categorie', 'exigences', 'lieu_intervention', 'date_souhaitee', 'date_limite',
            'urgence', 'budget', 'mode_budget', 'flexible', 'statut'
        ]

    def validate(self, attrs):
        instance = self.instance
        merged = {
            "categorie": attrs.get("categorie", instance.categorie if instance else None),
            "exigences": attrs.get("exigences", instance.exigences if instance else {}),
            "mode_budget": attrs.get("mode_budget", instance.mode_budget if instance else "budget_fixe"),
            "budget": attrs.get("budget", instance.budget if instance else None),
        }

        # N'imposer les exigences que si elles sont envoyées ou si la catégorie change réellement :
        # les besoins créés avant une évolution des questions restent modifiables.
        categorie_changed = (
            "categorie" in attrs and instance is not None and attrs.get("categorie") != instance.categorie
        )
        if "exigences" in attrs or categorie_changed or instance is None:
            _validate_besoin_category_exigences(merged)

        # N'imposer la cohérence budget/mode que si la tarification est modifiée.
        if any(key in attrs for key in ("mode_budget", "budget")):
            _validate_besoin_budget_mode(merged)
        return _link_besoin_service_type(attrs, merged["categorie"])

class BesoinCreateSerializer(serializers.ModelSerializer):
    """Serializer pour la création de besoins"""
    
    class Meta:
        model = Besoin
        fields = [
            'id', 'categorie', 'intitule', 'description', 'type_service',
            'sous_categorie', 'exigences', 'lieu_intervention', 'date_souhaitee', 'date_limite',
            'urgence', 'budget', 'mode_budget', 'flexible', 'statut'
        ]
        read_only_fields = ['id', 'statut']

    def validate(self, attrs):
        _validate_besoin_category_exigences(attrs)
        _validate_besoin_budget_mode(attrs)
        return _link_besoin_service_type(attrs, attrs.get("categorie"))
    
    def create(self, validated_data):
        validated_data['client'] = self.context['request'].user
        return super().create(validated_data)

class TransactionServiceSerializer(serializers.ModelSerializer):
    """Serializer pour les transactions de services"""
    fournisseur_nom = serializers.CharField(source='fournisseur.username', read_only=True)
    client_nom = serializers.CharField(source='client.username', read_only=True)
    prestation_intitule = serializers.CharField(source='prestation.intitule', read_only=True)
    besoin_intitule = serializers.CharField(source='besoin.intitule', read_only=True)
    besoin_mode_budget = serializers.CharField(source='besoin.mode_budget', read_only=True)
    besoin_lieu_intervention = serializers.CharField(source='besoin.lieu_intervention', read_only=True)
    prestation_mode_tarification = serializers.CharField(
        source='prestation.mode_tarification', read_only=True
    )
    avis = serializers.SerializerMethodField()
    
    class Meta:
        model = TransactionService
        fields = [
            'id', 'prestation', 'besoin', 'fournisseur', 'client',
            'fournisseur_nom', 'client_nom', 'prestation_intitule', 'besoin_intitule',
            'besoin_mode_budget', 'besoin_lieu_intervention', 'prestation_mode_tarification',
            'prix_final', 'statut', 'debut_confirme', 'fin_confirmee',
            'devis_montant_propose', 'devis_description', 'devis_statut',
            'devis_date_proposition', 'devis_date_reponse_client', 'devis_propose_par',
            'heure_debut', 'heure_fin',
            'travail_fournisseur_termine', 'travail_fournisseur_date',
            'verification_client_effectuee', 'verification_client_validee', 'verification_client_date',
            'demande_validation_admin', 'demande_validation_admin_date',
            'validation_admin_statut', 'validation_admin_date', 'validation_admin_par',
            'notes', 'created_at', 'updated_at', 'avis',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_avis(self, obj):
        try:
            avis = obj.avis
        except Avis.DoesNotExist:
            return None
        except Exception:
            # Table avis absente (migrate non appliqué) ou autre erreur relationnelle
            return None
        if avis is None:
            return None
        auteur = avis.auteur
        auteur_label = f'{auteur.first_name} {auteur.last_name}'.strip() or auteur.username
        return {
            'id': avis.id,
            'rating': avis.note,
            'comment': avis.commentaire,
            'date': avis.created_at,
            'auteur': auteur_label,
        }


class AvisSerializer(serializers.ModelSerializer):
    auteur_nom = serializers.SerializerMethodField()

    class Meta:
        model = Avis
        fields = ['id', 'transaction', 'note', 'commentaire', 'auteur_nom', 'created_at']
        read_only_fields = ['id', 'auteur_nom', 'created_at']

    def validate_note(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('La note doit être entre 1 et 5.')
        return value

    def get_auteur_nom(self, obj):
        auteur = obj.auteur
        return f'{auteur.first_name} {auteur.last_name}'.strip() or auteur.username

class MessageSerializer(serializers.ModelSerializer):
    """Serializer pour les messages"""
    expediteur_nom = serializers.CharField(source='expediteur.username', read_only=True)
    destinataire_nom = serializers.CharField(source='destinataire.username', read_only=True)
    piece_jointe_url = serializers.SerializerMethodField()
    piece_jointe_nom = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id', 'expediteur', 'destinataire', 'transaction',
            'expediteur_nom', 'destinataire_nom', 'sujet', 'contenu',
            'piece_jointe', 'piece_jointe_url', 'piece_jointe_nom',
            'lu', 'created_at'
        ]
        read_only_fields = ['id', 'expediteur', 'lu', 'created_at']

    def validate_piece_jointe(self, value):
        from .attachment_validation import validate_uploaded_attachment
        error = validate_uploaded_attachment(value)
        if error:
            raise serializers.ValidationError(error)
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        transaction = attrs.get('transaction')
        destinataire = attrs.get('destinataire')

        if transaction is not None and user and user.is_authenticated:
            parties = {transaction.client_id, transaction.fournisseur_id}
            if user.id not in parties and not getattr(user, 'is_admin_type', False):
                raise serializers.ValidationError(
                    {'transaction': 'Vous ne participez pas à cette collaboration.'}
                )
            if destinataire is not None and destinataire.id not in parties:
                raise serializers.ValidationError(
                    {'destinataire': 'Le destinataire doit être un participant de la collaboration.'}
                )

        return attrs

    def get_piece_jointe_url(self, obj):
        if not obj.piece_jointe:
            return None
        request = self.context.get('request')
        if request is None:
            return obj.piece_jointe.url
        return request.build_absolute_uri(obj.piece_jointe.url)

    def get_piece_jointe_nom(self, obj):
        if not obj.piece_jointe:
            return None
        return obj.piece_jointe.name.split('/')[-1]

# Alias pour compatibilité
ServiceCategorySerializer = CategorieServiceSerializer
ServiceOfferSerializer = PrestationSerializer
ServiceOfferCreateSerializer = PrestationCreateSerializer
ServiceNeedSerializer = BesoinSerializer
ServiceNeedCreateSerializer = BesoinCreateSerializer
ServiceNeedUpdateSerializer = BesoinUpdateSerializer
DemandeSerializer = BesoinSerializer
DemandeUpdateSerializer = BesoinUpdateSerializer
DemandeCreateSerializer = BesoinCreateSerializer
ServiceTransactionSerializer = TransactionServiceSerializer
