from datetime import date, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import ProfileClient, ProfileFournisseur
from payments.models import Paiement, PlanAbonnement
from payments.orange_money import OrangeMoneyResult
from payments.services import add_months

User = get_user_model()


@override_settings(ORANGE_MONEY_BACKEND="simulation", ORANGE_MONEY_ALLOW_SIMULATION=True)
class OrangeMoneyPaymentTests(TestCase):
    def setUp(self):
        cache.clear()
        self.api = APIClient()
        self.client_user = User.objects.create_user(
            username="pay_client",
            email="pay_client@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
        )
        ProfileClient.objects.create(user=self.client_user)
        self.plan = PlanAbonnement.objects.get(cible="client", duree_mois=12)
        self.plan.prix = 10000
        self.plan.actif = True
        self.plan.save()
        self.api.force_authenticate(self.client_user)

    def _pay(self, otp="123456", telephone="+226 70 00 00 01", plan=None):
        return self.api.post(
            reverse("payer_orange_money"),
            {"plan_id": (plan or self.plan).id, "telephone": telephone, "otp": otp},
            format="json",
        )

    def test_add_months_gere_les_fins_de_mois(self):
        self.assertEqual(add_months(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(add_months(date(2026, 3, 15), 12), date(2027, 3, 15))

    def test_paiement_reussi_active_le_premium_pour_12_mois(self):
        response = self._pay()
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        profile = ProfileClient.objects.get(user=self.client_user)
        today = timezone.localdate()
        self.assertEqual(profile.abonnement_type, "premium")
        self.assertTrue(profile.abonnement_actif)
        self.assertEqual(profile.abonnement_fin, add_months(today, 12) - timedelta(days=1))
        self.assertTrue(profile.can_self_launch_matching())
        paiement = Paiement.objects.get(user=self.client_user)
        self.assertEqual(paiement.statut, Paiement.STATUT_REUSSI)
        self.assertEqual(paiement.montant, 10000)
        self.assertEqual(paiement.telephone, "+22670000001")

    def test_paiement_avant_expiration_prolonge_la_periode(self):
        self._pay()
        first_end = ProfileClient.objects.get(user=self.client_user).abonnement_fin
        response = self._pay()
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        profile = ProfileClient.objects.get(user=self.client_user)
        self.assertEqual(
            profile.abonnement_fin,
            add_months(first_end + timedelta(days=1), 12) - timedelta(days=1),
        )

    def test_otp_refuse_n_active_rien(self):
        response = self._pay(otp="000000")
        self.assertEqual(response.status_code, status.HTTP_402_PAYMENT_REQUIRED)
        self.assertEqual(Paiement.objects.get().statut, Paiement.STATUT_ECHOUE)
        profile = ProfileClient.objects.get(user=self.client_user)
        self.assertEqual(profile.abonnement_type, "standard")

    def test_reponse_inconnue_reste_a_verifier(self):
        with mock.patch("payments.services.orange_money.pay", return_value=OrangeMoneyResult(ok=None)):
            response = self._pay()
        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED)
        self.assertEqual(Paiement.objects.get().statut, Paiement.STATUT_A_VERIFIER)
        self.assertFalse(ProfileClient.objects.get(user=self.client_user).can_self_launch_matching())

    def test_numero_hors_burkina_refuse(self):
        response = self._pay(telephone="+228 90 00 00 01")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Paiement.objects.exists())

    def test_formule_hors_vente_ou_autre_type_refusee(self):
        plan_fournisseur = PlanAbonnement.objects.get(cible="fournisseur")
        plan_fournisseur.prix = 20000
        plan_fournisseur.actif = True
        plan_fournisseur.save()
        self.assertEqual(self._pay(plan=plan_fournisseur).status_code, status.HTTP_403_FORBIDDEN)
        self.plan.actif = False
        self.plan.save()
        self.assertEqual(self._pay().status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(ORANGE_MONEY_ALLOW_SIMULATION=False)
    def test_simulation_interdite_en_production(self):
        response = self._pay()
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(ProfileClient.objects.get(user=self.client_user).abonnement_type, "standard")

    def test_mon_abonnement_liste_formules_et_historique(self):
        self._pay()
        response = self.api.get(reverse("mon_abonnement"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["abonnement"]["premium_actif"])
        self.assertEqual([p["id"] for p in response.data["plans"]], [self.plan.id])
        self.assertEqual(len(response.data["paiements"]), 1)

    def test_paiement_fournisseur(self):
        fournisseur = User.objects.create_user(
            username="pay_fournisseur",
            email="pay_fournisseur@example.com",
            password="TestPass123!!",
            type_utilisateur="fournisseur",
        )
        ProfileFournisseur.objects.create(user=fournisseur)
        plan = PlanAbonnement.objects.get(cible="fournisseur")
        plan.prix = 20000
        plan.actif = True
        plan.save()
        self.api.force_authenticate(fournisseur)
        response = self._pay(plan=plan)
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(ProfileFournisseur.objects.get(user=fournisseur).abonnement_type, "premium")


class PlanAdminTests(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.super_admin = User.objects.create_user(
            username="sa", email="sa@example.com", password="TestPass123!!",
            type_utilisateur="super_admin",
        )
        self.admin = User.objects.create_user(
            username="ad", email="ad@example.com", password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        self.plan = PlanAbonnement.objects.get(cible="client")

    def test_super_admin_fixe_le_prix_et_met_en_vente(self):
        self.api.force_authenticate(self.super_admin)
        url = reverse("admin_plan_detail", args=[self.plan.id])
        refused = self.api.patch(url, {"actif": True}, format="json")
        self.assertEqual(refused.status_code, status.HTTP_400_BAD_REQUEST)
        response = self.api.patch(url, {"prix": 15000, "actif": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.plan.refresh_from_db()
        self.assertEqual(self.plan.prix, 15000)
        self.assertTrue(self.plan.actif)

    def test_admin_en_lecture_seule(self):
        self.api.force_authenticate(self.admin)
        self.assertEqual(self.api.get(reverse("admin_plans")).status_code, status.HTTP_200_OK)
        response = self.api.patch(
            reverse("admin_plan_detail", args=[self.plan.id]), {"prix": 1}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.api.get(reverse("admin_paiements")).status_code, status.HTTP_200_OK)
