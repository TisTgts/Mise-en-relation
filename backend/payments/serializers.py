from rest_framework import serializers

from . import orange_money
from .models import Paiement, PlanAbonnement


class PlanAbonnementSerializer(serializers.ModelSerializer):
    code_otp_ussd = serializers.SerializerMethodField()

    class Meta:
        model = PlanAbonnement
        fields = [
            'id', 'cible', 'nom', 'description', 'prix', 'duree_mois', 'actif', 'ordre',
            'code_otp_ussd', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'code_otp_ussd']

    def get_code_otp_ussd(self, obj):
        return orange_money.otp_ussd_code(obj.prix)

    def validate(self, attrs):
        prix = attrs.get('prix', getattr(self.instance, 'prix', 0))
        actif = attrs.get('actif', getattr(self.instance, 'actif', False))
        duree = attrs.get('duree_mois', getattr(self.instance, 'duree_mois', 12))
        if actif and not prix:
            raise serializers.ValidationError(
                {'prix': 'Fixez un prix avant de mettre la formule en vente.'}
            )
        if not duree:
            raise serializers.ValidationError({'duree_mois': 'La durée doit être d\'au moins 1 mois.'})
        return attrs


class PaiementSerializer(serializers.ModelSerializer):
    plan_nom = serializers.CharField(source='plan.nom', read_only=True)
    statut_label = serializers.CharField(source='get_statut_display', read_only=True)
    moyen_label = serializers.CharField(source='get_moyen_display', read_only=True)

    class Meta:
        model = Paiement
        fields = [
            'id', 'reference', 'plan', 'plan_nom', 'moyen', 'moyen_label', 'montant',
            'duree_mois', 'telephone', 'statut', 'statut_label', 'operateur_transaction_id',
            'periode_debut', 'periode_fin', 'created_at',
        ]
        read_only_fields = fields


class AdminPaiementSerializer(PaiementSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_nom = serializers.SerializerMethodField()
    user_type = serializers.CharField(source='user.type_utilisateur', read_only=True)

    class Meta(PaiementSerializer.Meta):
        fields = PaiementSerializer.Meta.fields + [
            'user', 'user_email', 'user_nom', 'user_type', 'operateur_message',
        ]
        read_only_fields = fields

    def get_user_nom(self, obj):
        full = f'{obj.user.first_name} {obj.user.last_name}'.strip()
        return full or obj.user.username
