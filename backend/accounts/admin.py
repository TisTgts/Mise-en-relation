from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import (
    User,
    ProfileClient,
    ProfileFournisseur,
    PasswordResetCode,
    EmailConfirmationCode,
    PhoneVerificationCode,
    SmsLog,
)

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'email', 'type_utilisateur', 'est_verifie', 'telephone_verifie', 'created_at']
    list_filter = ['type_utilisateur', 'est_verifie', 'telephone_verifie', 'is_staff', 'is_active']
    search_fields = ['username', 'email', 'first_name', 'last_name']
    
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Informations supplémentaires', {
            'fields': ('type_utilisateur', 'telephone', 'telephone_verifie', 'photo_profil', 'est_verifie')
        }),
    )

@admin.register(ProfileFournisseur)
class ProfileFournisseurAdmin(admin.ModelAdmin):
    list_display = ['user', 'raison_sociale', 'note_moyenne', 'services_effectues', 'assurance_valide']
    list_filter = ['assurance_valide', 'annees_experience']
    search_fields = ['user__username', 'raison_sociale']

@admin.register(ProfileClient)
class ProfileClientAdmin(admin.ModelAdmin):
    list_display = [
        'user', 'raison_sociale', 'secteur_activite', 'abonnement_type',
        'abonnement_actif', 'frequence_besoins',
    ]
    list_filter = ['abonnement_type', 'abonnement_actif', 'secteur_activite']
    search_fields = ['user__username', 'raison_sociale', 'secteur_activite']


@admin.register(PasswordResetCode)
class PasswordResetCodeAdmin(admin.ModelAdmin):
    list_display = ['user', 'code', 'created_at', 'expires_at', 'used_at']
    list_filter = ['used_at']
    search_fields = ['user__email', 'code']
    readonly_fields = ['created_at']


@admin.register(EmailConfirmationCode)
class EmailConfirmationCodeAdmin(admin.ModelAdmin):
    list_display = ['user', 'code', 'created_at', 'expires_at', 'used_at']
    list_filter = ['used_at']
    search_fields = ['user__email', 'code']
    readonly_fields = ['created_at']


@admin.register(PhoneVerificationCode)
class PhoneVerificationCodeAdmin(admin.ModelAdmin):
    list_display = ['user', 'telephone', 'code', 'attempts', 'created_at', 'expires_at', 'used_at']
    list_filter = ['used_at']
    search_fields = ['user__email', 'telephone', 'code']
    readonly_fields = ['created_at']


@admin.register(SmsLog)
class SmsLogAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'telephone', 'purpose', 'backend', 'segments', 'success', 'user']
    list_filter = ['success', 'purpose', 'backend']
    search_fields = ['user__email', 'telephone', 'error']
    readonly_fields = [f.name for f in SmsLog._meta.fields]
