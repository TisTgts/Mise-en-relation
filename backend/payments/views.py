from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts.permissions import IsAdministrator, IsAdminReadSuperAdminWrite
from accounts.serializers import UserProfileSerializer

from . import orange_money
from .models import Paiement, PlanAbonnement
from .serializers import AdminPaiementSerializer, PaiementSerializer, PlanAbonnementSerializer
from .services import PaymentError, pay_with_orange_money, premium_until, profile_for


class PaymentRateThrottle(UserRateThrottle):
    scope = 'payment'


def _subscription_payload(user):
    profile = profile_for(user)
    fin = premium_until(profile)
    plans = PlanAbonnement.objects.filter(cible=user.type_utilisateur, actif=True, prix__gt=0)
    paiements = Paiement.objects.filter(user=user).select_related('plan')[:20]
    return {
        'abonnement': {
            'type': getattr(profile, 'abonnement_type', 'standard'),
            'premium_actif': fin is not None,
            'debut': getattr(profile, 'abonnement_debut', None),
            'fin': fin,
        },
        'plans': PlanAbonnementSerializer(plans, many=True).data,
        'paiements': PaiementSerializer(paiements, many=True).data,
        'simulation': orange_money.is_simulation(),
    }


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def mon_abonnement(request):
    """Statut Premium, formules en vente et historique des paiements de l'utilisateur."""
    if request.user.type_utilisateur not in ('client', 'fournisseur'):
        return Response(
            {'error': 'Réservé aux clients et aux fournisseurs.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    return Response(_subscription_payload(request.user))


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([PaymentRateThrottle])
def payer_orange_money(request):
    """Paie une formule avec Orange Money (numéro + code OTP généré par le payeur)."""
    try:
        paiement = pay_with_orange_money(
            request.user,
            request.data.get('plan_id'),
            request.data.get('telephone', ''),
            request.data.get('otp', ''),
        )
    except PaymentError as exc:
        return Response({'error': exc.message}, status=exc.status_code)

    fresh_user = get_user_model().objects.get(pk=request.user.pk)
    payload = _subscription_payload(fresh_user)
    payload['paiement'] = PaiementSerializer(paiement).data
    payload['user'] = UserProfileSerializer(fresh_user).data
    if paiement.statut == Paiement.STATUT_REUSSI:
        payload['message'] = (
            f'Paiement confirmé. Votre Premium est actif jusqu\'au '
            f'{paiement.periode_fin:%d/%m/%Y}.'
        )
        return Response(payload, status=status.HTTP_200_OK)
    if paiement.statut == Paiement.STATUT_A_VERIFIER:
        payload['message'] = (
            'Orange Money n\'a pas confirmé le paiement à temps. Ne payez pas une deuxième fois : '
            f'nous vérifions la référence {paiement.reference} et activerons votre Premium '
            'si le débit a eu lieu.'
        )
        return Response(payload, status=status.HTTP_202_ACCEPTED)
    payload['error'] = (
        'Paiement refusé par Orange Money. Vérifiez le numéro, le code OTP et votre solde.'
    )
    if paiement.operateur_message:
        payload['error'] += f' ({paiement.operateur_message})'
    return Response(payload, status=status.HTTP_402_PAYMENT_REQUIRED)


class AdminPlanListCreateView(generics.ListCreateAPIView):
    """Formules : lecture pour les admins, création réservée au super admin."""

    permission_classes = [IsAdminReadSuperAdminWrite]
    serializer_class = PlanAbonnementSerializer
    queryset = PlanAbonnement.objects.all()
    pagination_class = None


class AdminPlanDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminReadSuperAdminWrite]
    serializer_class = PlanAbonnementSerializer
    queryset = PlanAbonnement.objects.all()

    def destroy(self, request, *args, **kwargs):
        plan = self.get_object()
        if plan.paiements.exists():
            return Response(
                {'error': 'Cette formule a déjà été payée : retirez-la de la vente au lieu de la supprimer.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class AdminPaiementListView(generics.ListAPIView):
    """Historique de tous les paiements (administrateurs)."""

    permission_classes = [IsAdministrator]
    serializer_class = AdminPaiementSerializer

    def get_queryset(self):
        qs = Paiement.objects.select_related('user', 'plan')
        statut = self.request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)
        return qs
