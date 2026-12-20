from rest_framework import status, generics, permissions
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from django.contrib.auth import get_user_model
from django_filters.rest_framework import DjangoFilterBackend
from accounts.permissions import IsAdministrator
from accounts.throttling import (
    EmailCodeRateThrottle,
    LoginRateThrottle,
    RegisterRateThrottle,
    SmsCodeRateThrottle,
    SmsConfirmRateThrottle,
    TokenRefreshRateThrottle,
)
from .models import ProfileClient, ProfileFournisseur, DevicePushToken
from .email_confirmation import (
    confirm_email,
    request_email_confirmation,
    send_confirmation_email,
)
from .mail import expose_dev_codes
from .password_reset import confirm_password_reset, request_password_reset
from .phone_verification import confirm_phone, request_phone_verification
from .serializers import (
    UserRegistrationSerializer,
    UserLoginSerializer,
    UserProfileSerializer,
    UserUpdateSerializer,
    ProfileFournisseurSerializer,
    ProfileClientSerializer,
    ProfileFournisseurUpdateSerializer,
    ProfileClientUpdateSerializer,
    PublicProfileFournisseurSerializer,
    PublicProfileClientSerializer,
)

User = get_user_model()

class UserListView(generics.ListAPIView):
    """Vue pour lister tous les utilisateurs (admin uniquement)"""
    permission_classes = [permissions.IsAuthenticated, IsAdministrator]
    queryset = User.objects.all()
    serializer_class = UserProfileSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['type_utilisateur', 'is_active']
    search_fields = ['first_name', 'last_name', 'email', 'username']
    ordering_fields = ['date_joined', 'last_login']
    ordering = ['-date_joined']

class ProviderListView(generics.ListAPIView):
    """Liste publique des fournisseurs — sans email / téléphone."""
    queryset = ProfileFournisseur.objects.select_related('user').all()
    serializer_class = PublicProfileFournisseurSerializer
    permission_classes = [permissions.AllowAny]

class ClientProviderListView(generics.ListAPIView):
    """Liste des clients (auth requise) — sans email / téléphone."""
    queryset = ProfileClient.objects.select_related('user').all()
    serializer_class = PublicProfileClientSerializer
    permission_classes = [permissions.IsAuthenticated]

class RegisterView(generics.CreateAPIView):
    """Vue pour l'inscription des utilisateurs"""
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [RegisterRateThrottle]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        confirmation_code = send_confirmation_email(user)
        refresh = RefreshToken.for_user(user)

        payload = {
            'user': UserProfileSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'email_confirmation_required': True,
            'message': (
                'Compte créé. Un code de confirmation a été envoyé à votre adresse e-mail.'
            ),
        }
        if expose_dev_codes():
            payload['dev_code'] = confirmation_code
        return Response(payload, status=status.HTTP_201_CREATED)

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([LoginRateThrottle])
def login_view(request):
    """Vue pour la connexion des utilisateurs"""
    serializer = UserLoginSerializer(data=request.data, context={'request': request})
    serializer.is_valid(raise_exception=True)
    
    user = serializer.validated_data['user']
    refresh = RefreshToken.for_user(user)
    
    return Response({
        'user': UserProfileSerializer(user).data,
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    })

@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def logout_view(request):
    """Déconnexion de l'appareil courant (blacklist du refresh fourni)."""
    refresh_token = request.data.get('refresh')
    if not refresh_token:
        return Response({'error': 'Token refresh requis'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
    except Exception:
        return Response({'error': 'Token invalide'}, status=status.HTTP_400_BAD_REQUEST)

    push = request.data.get('push_token')
    if push:
        DevicePushToken.objects.filter(user=request.user, token=push).delete()

    return Response({'message': 'Déconnexion réussie'})


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def logout_all_view(request):
    """
    Déconnexion de tous les appareils : blacklist de tous les refresh tokens
    de l'utilisateur + suppression des tokens push.
    """
    from rest_framework_simplejwt.token_blacklist.models import (
        BlacklistedToken,
        OutstandingToken,
    )

    user = request.user
    outstanding = OutstandingToken.objects.filter(user=user)
    for outstanding_token in outstanding:
        BlacklistedToken.objects.get_or_create(token=outstanding_token)

    # Sécurité : blacklist aussi le refresh envoyé (au cas où non encore tracké)
    refresh_token = request.data.get('refresh')
    if refresh_token:
        try:
            RefreshToken(refresh_token).blacklist()
        except Exception:
            pass

    deleted_push, _ = DevicePushToken.objects.filter(user=user).delete()

    return Response({
        'message': 'Déconnexion de tous les appareils réussie',
        'sessions_revoked': outstanding.count(),
        'push_tokens_removed': deleted_push,
    })


def _revoke_all_sessions(user, refresh_token=None):
    """Blacklist tous les refresh tokens + push tokens d'un utilisateur."""
    from rest_framework_simplejwt.token_blacklist.models import (
        BlacklistedToken,
        OutstandingToken,
    )

    outstanding = OutstandingToken.objects.filter(user=user)
    for outstanding_token in outstanding:
        BlacklistedToken.objects.get_or_create(token=outstanding_token)
    if refresh_token:
        try:
            RefreshToken(refresh_token).blacklist()
        except Exception:
            pass
    DevicePushToken.objects.filter(user=user).delete()
    return outstanding.count()


@api_view(['POST', 'DELETE'])
@permission_classes([permissions.IsAuthenticated])
def delete_account_view(request):
    """
    Suppression / anonymisation du compte (droit à l'effacement).
    Corps attendu : { "confirmation": "SUPPRIMER", "refresh": "..." }.
    Les collaborations historiques sont conservées anonymisées pour l'autre partie.
    """
    if request.user.type_utilisateur in getattr(User, 'ADMIN_TYPES', ('administrateur', 'super_admin')):
        return Response(
            {'error': 'Les comptes administrateurs ne peuvent pas être supprimés via cette API.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    confirmation = (request.data.get('confirmation') or '').strip().upper()
    if confirmation != 'SUPPRIMER':
        return Response(
            {
                'error': 'Confirmation invalide. Envoyez confirmation: "SUPPRIMER".',
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = request.user
    user_id = user.id
    _revoke_all_sessions(user, request.data.get('refresh'))

    # Anonymiser plutôt que hard-delete (intégrité collabs / messages)
    stamp = f'deleted_{user_id}_{timezone_now_compact()}'
    user.email = f'{stamp}@deleted.local'
    user.username = stamp[:150]
    user.first_name = ''
    user.last_name = ''
    user.telephone = ''
    user.is_active = False
    user.set_unusable_password()
    if getattr(user, 'photo_profil', None):
        try:
            user.photo_profil.delete(save=False)
        except Exception:
            pass
        user.photo_profil = None
    user.save()

    # Nettoyer profils métier sensibles
    pc = ProfileClient.objects.filter(user=user).first()
    if pc:
        pc.raison_sociale = ''
        pc.contact_principal = ''
        pc.emplacement = {}
        pc.save(update_fields=['raison_sociale', 'contact_principal', 'emplacement', 'updated_at'])
    pf = ProfileFournisseur.objects.filter(user=user).first()
    if pf:
        pf.raison_sociale = ''
        pf.emplacement = {}
        pf.save(update_fields=['raison_sociale', 'emplacement', 'updated_at'])

    return Response(
        {'message': 'Compte anonymisé et désactivé. Vous êtes déconnecté.'},
        status=status.HTTP_200_OK,
    )


def timezone_now_compact():
    from django.utils import timezone
    return timezone.now().strftime('%Y%m%d%H%M%S')


class ProfileView(generics.RetrieveUpdateAPIView):
    """Profil métier (client ou fournisseur) : lecture et mise à jour des champs du modèle lié."""
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        user = self.request.user
        if user.type_utilisateur == 'fournisseur':
            profile, _ = ProfileFournisseur.objects.get_or_create(user=user)
            return profile
        if user.type_utilisateur == 'client':
            profile, _ = ProfileClient.objects.get_or_create(user=user)
            return profile
        return user

    def get_serializer_class(self):
        user = self.request.user
        if self.request.method in ('PUT', 'PATCH'):
            if user.type_utilisateur == 'fournisseur':
                return ProfileFournisseurUpdateSerializer
            if user.type_utilisateur == 'client':
                return ProfileClientUpdateSerializer
            return UserUpdateSerializer
        if user.type_utilisateur == 'fournisseur':
            return ProfileFournisseurSerializer
        if user.type_utilisateur == 'client':
            return ProfileClientSerializer
        return UserProfileSerializer

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_profile_view(request):
    """Vue pour obtenir le profil utilisateur simple"""
    serializer = UserProfileSerializer(request.user)
    return Response(serializer.data)

class CurrentUserView(generics.RetrieveUpdateAPIView):
    """Utilisateur courant : lecture et mise à jour (nom, téléphone, photo)."""
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        user = self.request.user
        if user.type_utilisateur == 'client':
            ProfileClient.objects.get_or_create(user=user)
            return User.objects.select_related('profile_client').get(pk=user.pk)
        return user

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return UserUpdateSerializer
        return UserProfileSerializer


class ThrottledTokenRefreshView(TokenRefreshView):
    """Renouvellement JWT avec limitation de débit."""

    throttle_classes = [TokenRefreshRateThrottle]


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([EmailCodeRateThrottle])
def password_reset_request(request):
    """Demande un code de réinitialisation (email)."""
    email = request.data.get('email', '')
    payload = request_password_reset(email)
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([EmailCodeRateThrottle])
def password_reset_confirm(request):
    """Valide le code et définit le nouveau mot de passe."""
    ok, message = confirm_password_reset(
        request.data.get('email', ''),
        request.data.get('code', ''),
        request.data.get('password') or request.data.get('new_password', ''),
    )
    if not ok:
        return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)
    return Response({'message': message}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([EmailCodeRateThrottle])
def email_confirmation_request(request):
    """Renvoie un code de confirmation d'e-mail (inscription)."""
    if request.user and request.user.is_authenticated:
        payload = request_email_confirmation(user=request.user)
    else:
        payload = request_email_confirmation(email=request.data.get('email', ''))
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([EmailCodeRateThrottle])
def email_confirmation_confirm(request):
    """Valide le code et envoie le message de bienvenue."""
    ok, message, user = confirm_email(
        request.data.get('email', ''),
        request.data.get('code', ''),
    )
    if not ok:
        return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)
    payload = {'message': message, 'est_verifie': True}
    if user is not None:
        payload['user'] = UserProfileSerializer(user).data
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([SmsCodeRateThrottle])
def phone_verification_request(request):
    """Envoie un code OTP par SMS au numéro du compte (ou au numéro fourni)."""
    ok, payload = request_phone_verification(
        request.user,
        request.data.get('telephone', ''),
    )
    if not ok:
        code = (
            status.HTTP_429_TOO_MANY_REQUESTS
            if payload.get('retry_after')
            else status.HTTP_400_BAD_REQUEST
        )
        return Response(payload, status=code)
    request.user.refresh_from_db()
    payload['user'] = UserProfileSerializer(request.user).data
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([SmsConfirmRateThrottle])
def phone_verification_confirm(request):
    """Valide le code SMS : confirme le téléphone et active le compte."""
    ok, message = confirm_phone(request.user, request.data.get('code', ''))
    if not ok:
        return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)
    request.user.refresh_from_db()
    return Response(
        {
            'message': message,
            'est_verifie': True,
            'telephone_verifie': True,
            'user': UserProfileSerializer(request.user).data,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['POST', 'DELETE'])
@permission_classes([permissions.IsAuthenticated])
def push_token_view(request):
    """Enregistre ou retire un token Expo Push pour l'appareil courant."""
    token = (request.data.get('token') or '').strip()
    if not token:
        return Response({'error': 'Token requis.'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'DELETE':
        DevicePushToken.objects.filter(user=request.user, token=token).delete()
        return Response({'message': 'Token retiré.'}, status=status.HTTP_200_OK)

    platform = (request.data.get('platform') or '')[:20]
    obj, _ = DevicePushToken.objects.update_or_create(
        token=token,
        defaults={'user': request.user, 'platform': platform},
    )
    return Response(
        {'id': obj.id, 'token': obj.token, 'platform': obj.platform},
        status=status.HTTP_200_OK,
    )
