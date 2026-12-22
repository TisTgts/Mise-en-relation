from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from django.core import mail

from accounts.client_premium import client_can_self_launch_matching
from accounts.models import (
    EmailConfirmationCode,
    PhoneVerificationCode,
    ProfileClient,
    ProfileFournisseur,
    SmsLog,
)
from accounts.sms import count_segments, normalize_phone


User = get_user_model()


class AccountsApiTests(TestCase):
    def setUp(self):
        self.client_api = APIClient()
        self.password = "TestPass123!!"

    def test_register_client_cree_utilisateur_et_profil(self):
        payload = {
            "username": "client_api",
            "email": "client_api@example.com",
            "first_name": "Client",
            "last_name": "API",
            "telephone": "770000001",
            "type_utilisateur": "client",
            "password": self.password,
            "password_confirm": self.password,
        }

        response = self.client_api.post(reverse("register"), payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", response.data)
        self.assertTrue(response.data.get("email_confirmation_required"))
        user = User.objects.get(username="client_api")
        self.assertEqual(user.type_utilisateur, "client")
        self.assertFalse(user.est_verifie)
        self.assertTrue(ProfileClient.objects.filter(user=user).exists())
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("confirm", mail.outbox[0].subject.lower())
        self.assertTrue(EmailConfirmationCode.objects.filter(user=user, used_at__isnull=True).exists())

    def test_register_fournisseur_cree_profil_fournisseur(self):
        payload = {
            "username": "fournisseur_api",
            "email": "fournisseur_api@example.com",
            "first_name": "Fournisseur",
            "last_name": "API",
            "telephone": "770000002",
            "type_utilisateur": "fournisseur",
            "password": self.password,
            "password_confirm": self.password,
        }

        response = self.client_api.post(reverse("register"), payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="fournisseur_api")
        self.assertTrue(ProfileFournisseur.objects.filter(user=user).exists())

    def test_login_et_endpoint_me(self):
        user = User.objects.create_user(
            username="user_login",
            email="user_login@example.com",
            password=self.password,
            type_utilisateur="client",
        )

        login_response = self.client_api.post(
            reverse("login"),
            {"email": user.email, "password": self.password},
            format="json",
        )

        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_response.data)
        token = login_response.data["access"]

        self.client_api.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        me_response = self.client_api.get(reverse("current_user"))

        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data["username"], user.username)


class AuthRateLimitTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client_api = APIClient()
        self.password = "TestPass123!!"
        User.objects.create_user(
            username="throttle_user",
            email="throttle@example.com",
            password=self.password,
            type_utilisateur="client",
        )

    def test_login_rate_limit_retourne_429(self):
        url = reverse("login")
        payload = {"email": "throttle@example.com", "password": "wrong-password"}

        for _ in range(5):
            response = self.client_api.post(url, payload, format="json")
            self.assertIn(response.status_code, (status.HTTP_400_BAD_REQUEST, status.HTTP_401_UNAUTHORIZED))

        blocked = self.client_api.post(url, payload, format="json")
        self.assertEqual(blocked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn("detail", blocked.data)


class ClientPremiumModelTests(TestCase):
    """Logique d'éligibilité au lancement autonome du matching (Premium)."""

    def setUp(self):
        self.client_user = User.objects.create_user(
            username="premium_client",
            email="premium_client@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
        )
        self.profile, _ = ProfileClient.objects.get_or_create(user=self.client_user)
        self.today = timezone.localdate()

    def _set_premium(self, **kwargs):
        defaults = {
            "abonnement_type": "premium",
            "abonnement_actif": True,
            "abonnement_debut": None,
            "abonnement_fin": None,
        }
        defaults.update(kwargs)
        for attr, value in defaults.items():
            setattr(self.profile, attr, value)
        self.profile.save()

    def test_client_standard_ne_peut_pas_lancer_matching(self):
        self._set_premium(abonnement_type="standard", abonnement_actif=False)
        self.assertFalse(self.profile.can_self_launch_matching())
        self.assertFalse(client_can_self_launch_matching(self.client_user))

    def test_premium_actif_peut_lancer_matching(self):
        self._set_premium()
        self.assertTrue(self.profile.can_self_launch_matching())
        self.assertTrue(client_can_self_launch_matching(self.client_user))

    def test_premium_type_sans_activation_ne_peut_pas(self):
        self._set_premium(abonnement_actif=False)
        self.assertFalse(self.profile.can_self_launch_matching())

    def test_premium_expire_ne_peut_pas_lancer(self):
        self._set_premium(abonnement_fin=self.today - timedelta(days=1))
        self.assertFalse(self.profile.can_self_launch_matching())

    def test_premium_pas_encore_commence_ne_peut_pas_lancer(self):
        self._set_premium(abonnement_debut=self.today + timedelta(days=2))
        self.assertFalse(self.profile.can_self_launch_matching())

    def test_premium_dans_la_fenetre_valide(self):
        self._set_premium(
            abonnement_debut=self.today - timedelta(days=1),
            abonnement_fin=self.today + timedelta(days=30),
        )
        self.assertTrue(self.profile.can_self_launch_matching())

    def test_utilitaire_refuse_un_fournisseur(self):
        fournisseur = User.objects.create_user(
            username="premium_fournisseur",
            email="premium_fournisseur@example.com",
            password="TestPass123!!",
            type_utilisateur="fournisseur",
        )
        self.assertFalse(client_can_self_launch_matching(fournisseur))


class EmailFlowTests(TestCase):
    def setUp(self):
        self.client_api = APIClient()
        self.password = "TestPass123!!"

    def test_confirmation_puis_bienvenue(self):
        register = self.client_api.post(
            reverse("register"),
            {
                "username": "mail_user",
                "email": "mail_user@example.com",
                "first_name": "Mail",
                "last_name": "User",
                "telephone": "770000099",
                "type_utilisateur": "client",
                "password": self.password,
                "password_confirm": self.password,
            },
            format="json",
        )
        self.assertEqual(register.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="mail_user@example.com")
        code = EmailConfirmationCode.objects.get(user=user).code
        mail.outbox.clear()

        confirm = self.client_api.post(
            reverse("email_confirmation_confirm"),
            {"email": user.email, "code": code},
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.est_verifie)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("bienvenue", mail.outbox[0].subject.lower())

    def test_password_reset_envoie_un_email(self):
        user = User.objects.create_user(
            username="reset_user",
            email="reset_user@example.com",
            password=self.password,
            type_utilisateur="client",
        )
        response = self.client_api.post(
            reverse("password_reset_request"),
            {"email": user.email},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("réinitialisation", mail.outbox[0].subject.lower())


@override_settings(SMS_BACKEND="console", SMS_DEFAULT_PHONE_PREFIX="+228")
class PhoneVerificationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client_api = APIClient()
        self.user = User.objects.create_user(
            username="sms_user",
            email="sms_user@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
            telephone="90 12 34 56",
        )
        self.client_api.force_authenticate(self.user)

    def _request_code(self, **data):
        return self.client_api.post(reverse("phone_verification_request"), data, format="json")

    def _confirm(self, code):
        return self.client_api.post(
            reverse("phone_verification_confirm"), {"code": code}, format="json"
        )

    def test_normalisation_du_numero(self):
        self.assertEqual(normalize_phone("90 12 34 56"), "+22890123456")
        self.assertEqual(normalize_phone("+226 70 00 00 00"), "+22670000000")
        self.assertEqual(normalize_phone("0022890123456"), "+22890123456")
        self.assertEqual(normalize_phone("12"), "")

    def test_code_sms_confirme_le_compte_et_envoie_la_bienvenue(self):
        response = self._request_code()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        verification = PhoneVerificationCode.objects.get(user=self.user)
        self.assertEqual(verification.telephone, "+22890123456")

        mail.outbox.clear()
        confirm = self._confirm(verification.code)
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.telephone_verifie)
        self.assertTrue(self.user.est_verifie)
        self.assertEqual(len(mail.outbox), 1)

    def test_mauvais_code_refuse_puis_bloque(self):
        self._request_code()
        for _ in range(5):
            response = self._confirm("000000")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(PhoneVerificationCode.objects.filter(user=self.user).exists())
        self.user.refresh_from_db()
        self.assertFalse(self.user.telephone_verifie)

    def test_renvoi_trop_rapide_refuse(self):
        self.assertEqual(self._request_code().status_code, status.HTTP_200_OK)
        self.assertEqual(self._request_code().status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_nouveau_numero_remplace_le_numero_du_compte(self):
        response = self._request_code(telephone="+226 70 11 22 33")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.telephone, "+226 70 11 22 33")
        verification = PhoneVerificationCode.objects.get(user=self.user)
        self.assertEqual(verification.telephone, "+22670112233")

    def test_changer_de_numero_retire_la_verification(self):
        self.user.telephone_verifie = True
        self.user.save()
        response = self.client_api.patch(
            reverse("current_user"), {"telephone": "91 00 00 00"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertFalse(self.user.telephone_verifie)

    def test_anonyme_refuse(self):
        response = APIClient().post(reverse("phone_verification_request"), {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_envoi_journalise(self):
        self._request_code()
        log = SmsLog.objects.get()
        self.assertTrue(log.success)
        self.assertEqual(log.user, self.user)
        self.assertEqual(log.purpose, "verification_telephone")
        self.assertNotIn("12 34", log.telephone)


class SmsSegmentsTests(TestCase):
    def test_segments(self):
        self.assertEqual(count_segments("a" * 160), 1)
        self.assertEqual(count_segments("a" * 161), 2)
        self.assertEqual(count_segments("ê" * 70), 1)
        self.assertEqual(count_segments("ê" * 71), 2)


@override_settings(SMS_BACKEND="orange", SMS_LOW_BALANCE_THRESHOLD=100)
class SmsBalanceViewTests(TestCase):
    def setUp(self):
        cache.clear()
        self.url = reverse("superadmin_sms")
        self.super_admin = User.objects.create_user(
            username="sa_sms", email="sa_sms@example.com", password="TestPass123!!",
            type_utilisateur="super_admin",
        )
        self.api = APIClient()
        self.api.force_authenticate(self.super_admin)
        SmsLog.objects.create(telephone="+226 •• •• 33", backend="orange", success=True, segments=2)
        SmsLog.objects.create(telephone="+226 •• •• 44", backend="orange", success=False)

    def _fake_orange(self, resource):
        return {
            "contracts": [{"country": "BFA", "offerName": "SMS_OCB", "availableUnits": 60,
                           "status": "ACTIVE", "expirationDate": "2027-03-01T00:00:00Z"}],
            "statistics": {"partnerStatistics": {"statistics": [{"serviceStatistics": [
                {"country": "BFA", "countryStatistics": [{"applicationId": "app", "usage": "40"}]}
            ]}]}},
            "purchaseorders": {"purchaseOrders": [{"bundleDescription": "100 SMS",
                "orderExecutioninformation": {"date": "2026-12-01", "amount": 5000,
                                              "currency": "XOF", "country": "BFA"}}]},
        }[resource]

    def test_solde_et_consommation(self):
        with patch("accounts.sms._orange_admin_get", side_effect=self._fake_orange):
            data = self.api.get(self.url).json()
        self.assertEqual(data["local"]["all_time"]["success"], 1)
        self.assertEqual(data["local"]["all_time"]["failed"], 1)
        self.assertEqual(data["local"]["all_time"]["segments"], 2)
        orange = data["orange"]
        self.assertTrue(orange["ok"])
        self.assertEqual(orange["available_units"], 60)
        self.assertEqual(orange["used_units"], 40)
        self.assertTrue(orange["low_balance"])
        self.assertEqual(orange["purchases"][0]["bundle"], "100 SMS")

    def test_orange_injoignable(self):
        with patch("accounts.sms._orange_admin_get", side_effect=RuntimeError("identifiants manquants")):
            data = self.api.get(self.url).json()
        self.assertFalse(data["orange"]["ok"])
        self.assertIn("identifiants", data["orange"]["error"])

    def test_reserve_au_super_admin(self):
        admin = User.objects.create_user(
            username="adm_sms", email="adm_sms@example.com", password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        api = APIClient()
        api.force_authenticate(admin)
        self.assertEqual(api.get(self.url).status_code, status.HTTP_403_FORBIDDEN)
