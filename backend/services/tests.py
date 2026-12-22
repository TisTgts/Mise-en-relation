from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import ProfileClient, ProfileFournisseur
from services.category_config import BESOIN, PRESTATION, fields_for, required_keys, service_type_names
from services.models import (
    Besoin,
    CategorieService,
    ChampCategorie,
    Prestation,
    SousCategorieService,
    TransactionService,
)


def _cat(nom):
    return CategorieService.objects.get(nom=nom)


def fields_for_category(nom):
    return fields_for(_cat(nom), BESOIN)


def required_fields_for_besoin_category(nom):
    return required_keys(_cat(nom), BESOIN)


def service_types_for_category(nom):
    return service_type_names(_cat(nom))


def prestation_fields_for_category(nom):
    return fields_for(_cat(nom), PRESTATION)


User = get_user_model()


class ServicesApiTests(TestCase):
    def setUp(self):
        now = timezone.now()
        self.now = now
        self.client_api = APIClient()

        self.fournisseur = User.objects.create_user(
            username="fournisseur_srv",
            email="fournisseur_srv@example.com",
            password="TestPass123!!",
            type_utilisateur="fournisseur",
        )
        self.client_user = User.objects.create_user(
            username="client_srv",
            email="client_srv@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
        )
        ProfileFournisseur.objects.update_or_create(
            user=self.fournisseur,
            defaults={
                "types_services_offerts": ["nettoyage", "entretien bureaux"],
                "zones_couverture": ["Dakar"],
            },
        )
        self.categorie = CategorieService.objects.create(nom="Nettoyage")

    def _payload_prestation(self):
        return {
            "categorie": self.categorie.id,
            "intitule": "Nettoyage bureaux",
            "description": "Service de nettoyage complet",
            "type_prestation": "nettoyage",
            "caracteristiques": {"materiel": True},
            "zones_intervention": ["Dakar"],
            "disponibilite_debut": (self.now + timedelta(hours=1)).isoformat(),
            "disponibilite_fin": (self.now + timedelta(days=2)).isoformat(),
            "mode_tarification": "forfait",
            "tarif_min": "20000.00",
            "tarif_max": "50000.00",
        }

    def _payload_besoin(self):
        return {
            "categorie": self.categorie.id,
            "intitule": "Besoin nettoyage local",
            "description": "Nettoyage après travaux",
            "type_service": "nettoyage",
            "exigences": {"urgence": "haute"},
            "lieu_intervention": "Dakar Plateau",
            "date_souhaitee": (self.now + timedelta(hours=3)).isoformat(),
            "date_limite": (self.now + timedelta(days=1)).isoformat(),
            "urgence": "haute",
            "budget": "45000.00",
            "flexible": True,
        }

    def test_categories_public_est_accessible(self):
        response = self.client_api.get(reverse("category-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 1)

    def test_fournisseur_peut_creer_prestation(self):
        self.client_api.force_authenticate(user=self.fournisseur)
        response = self.client_api.post(
            reverse("prestation-list-create"),
            self._payload_prestation(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Prestation.objects.count(), 1)
        self.assertEqual(Prestation.objects.first().fournisseur, self.fournisseur)

    def test_fournisseur_ne_peut_pas_creer_prestation_hors_profil(self):
        self.client_api.force_authenticate(user=self.fournisseur)
        cat_info = CategorieService.objects.create(nom="Informatique & Digital")
        payload = self._payload_prestation()
        payload["categorie"] = cat_info.id
        payload["type_prestation"] = "développement logiciel"
        payload["intitule"] = "Développement ERP"
        response = self.client_api.post(
            reverse("prestation-list-create"),
            payload,
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_client_ne_peut_pas_creer_prestation(self):
        self.client_api.force_authenticate(user=self.client_user)
        response = self.client_api.post(
            reverse("prestation-list-create"),
            self._payload_prestation(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_client_peut_creer_besoin(self):
        self.client_api.force_authenticate(user=self.client_user)
        response = self.client_api.post(
            reverse("besoin-list-create"),
            self._payload_besoin(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Besoin.objects.count(), 1)
        self.assertEqual(Besoin.objects.first().client, self.client_user)

    def test_client_peut_creer_besoin_sur_devis_sans_budget(self):
        self.client_api.force_authenticate(user=self.client_user)
        payload = self._payload_besoin()
        payload["mode_budget"] = "sur_devis"
        payload["budget"] = None
        response = self.client_api.post(
            reverse("besoin-list-create"),
            payload,
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Besoin.objects.latest("id").mode_budget, "sur_devis")

    def test_client_ne_peut_pas_creer_besoin_budget_fixe_sans_budget(self):
        self.client_api.force_authenticate(user=self.client_user)
        payload = self._payload_besoin()
        payload["mode_budget"] = "budget_fixe"
        payload["budget"] = None
        response = self.client_api.post(
            reverse("besoin-list-create"),
            payload,
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("budget", response.data)

    def test_client_ne_peut_pas_creer_besoin_it_sans_exigences_requises(self):
        self.client_api.force_authenticate(user=self.client_user)
        cat_it = CategorieService.objects.create(nom="Informatique & Digital")
        payload = self._payload_besoin()
        payload["categorie"] = cat_it.id
        payload["type_service"] = "Développement logiciel"
        payload["exigences"] = {"structure": "Boutique / commerce"}  # objectif manquant

        response = self.client_api.post(
            reverse("besoin-list-create"),
            payload,
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("exigences", response.data)

    def test_client_peut_creer_besoin_it_avec_exigences_requises(self):
        self.client_api.force_authenticate(user=self.client_user)
        cat_it = CategorieService.objects.create(nom="Informatique & Digital")
        payload = self._payload_besoin()
        payload["categorie"] = cat_it.id
        payload["type_service"] = "Développement logiciel"
        payload["exigences"] = {
            "structure": "Boutique / commerce",
            "objectif": "Suivre mes ventes et mon stock",
        }

        response = self.client_api.post(
            reverse("besoin-list-create"),
            payload,
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        besoin_id = response.data["id"]
        detail = self.client_api.get(reverse("besoin-detail", args=[besoin_id]))
        labels = {item["key"]: item["label"] for item in detail.data["exigences_detail"]}
        self.assertEqual(labels["objectif"], "Qu'est-ce que vous voulez obtenir ?")

    def test_modification_besoin_ancien_format_sans_toucher_exigences(self):
        cat_it = CategorieService.objects.create(nom="Informatique & Digital")
        besoin = Besoin.objects.create(
            client=self.client_user,
            categorie=cat_it,
            intitule="Ancien besoin",
            description="Créé avec les anciennes questions",
            type_service="Développement logiciel",
            exigences={"contexte_technique": "ERP interne", "stack_souhaitee": "Django"},
            lieu_intervention="Lomé",
            mode_budget="a_negocier",
        )
        self.client_api.force_authenticate(user=self.client_user)
        response = self.client_api.patch(
            reverse("besoin-detail", args=[besoin.id]),
            {"intitule": "Ancien besoin renommé"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)

    def test_creation_transaction_met_a_jour_statuts(self):
        prestation = Prestation.objects.create(
            fournisseur=self.fournisseur,
            categorie=self.categorie,
            intitule="Prestation transaction",
            description="desc",
            type_prestation="nettoyage",
            caracteristiques={},
            zones_intervention=["Dakar"],
            disponibilite_debut=self.now,
            disponibilite_fin=self.now + timedelta(days=1),
            mode_tarification="forfait",
            tarif_min=Decimal("10000.00"),
            tarif_max=Decimal("50000.00"),
            statut="active",
        )
        besoin = Besoin.objects.create(
            client=self.client_user,
            categorie=self.categorie,
            intitule="Besoin transaction",
            description="desc",
            type_service="nettoyage",
            exigences={},
            lieu_intervention="Dakar",
            date_souhaitee=self.now + timedelta(hours=1),
            date_limite=self.now + timedelta(days=1),
            budget=Decimal("30000.00"),
            statut="ouverte",
        )

        self.client_api.force_authenticate(user=self.client_user)
        response = self.client_api.post(
            reverse("transaction-create"),
            {
                "offer_id": prestation.id,
                "need_id": besoin.id,
                "final_price": "28000.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        prestation.refresh_from_db()
        besoin.refresh_from_db()
        self.assertEqual(prestation.statut, "inactive")
        self.assertEqual(besoin.statut, "en_cours")

    def _create_transaction_fixture(self):
        prestation = Prestation.objects.create(
            fournisseur=self.fournisseur,
            categorie=self.categorie,
            intitule="Prestation workflow",
            description="desc",
            type_prestation="nettoyage",
            caracteristiques={},
            zones_intervention=["Dakar"],
            disponibilite_debut=self.now,
            disponibilite_fin=self.now + timedelta(days=1),
            mode_tarification="forfait",
            tarif_min=Decimal("10000.00"),
            tarif_max=Decimal("50000.00"),
            statut="active",
        )
        besoin = Besoin.objects.create(
            client=self.client_user,
            categorie=self.categorie,
            intitule="Besoin workflow",
            description="desc",
            type_service="nettoyage",
            exigences={},
            lieu_intervention="Dakar",
            date_souhaitee=self.now + timedelta(hours=1),
            date_limite=self.now + timedelta(days=1),
            budget=Decimal("30000.00"),
            statut="en_cours",
        )
        return TransactionService.objects.create(
            prestation=prestation,
            besoin=besoin,
            fournisseur=self.fournisseur,
            client=self.client_user,
            prix_final=Decimal("28000.00"),
            statut="en_cours",
        )

    def _create_quote_transaction_fixture(self):
        prestation = Prestation.objects.create(
            fournisseur=self.fournisseur,
            categorie=self.categorie,
            intitule="Prestation devis",
            description="desc",
            type_prestation="nettoyage",
            caracteristiques={},
            zones_intervention=["Dakar"],
            disponibilite_debut=self.now,
            disponibilite_fin=self.now + timedelta(days=1),
            mode_tarification="devis",
            statut="active",
        )
        besoin = Besoin.objects.create(
            client=self.client_user,
            categorie=self.categorie,
            intitule="Besoin devis",
            description="desc",
            type_service="nettoyage",
            exigences={},
            lieu_intervention="Dakar",
            date_souhaitee=self.now + timedelta(hours=1),
            date_limite=self.now + timedelta(days=1),
            mode_budget="sur_devis",
            statut="en_cours",
        )
        return TransactionService.objects.create(
            prestation=prestation,
            besoin=besoin,
            fournisseur=self.fournisseur,
            client=self.client_user,
            statut="en_attente",
            devis_statut="a_proposer",
        )

    def test_workflow_fournisseur_client_cloture(self):
        tx = self._create_transaction_fixture()

        self.client_api.force_authenticate(user=self.fournisseur)
        r1 = self.client_api.post(reverse("transaction-fournisseur-work-done", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        self.client_api.force_authenticate(user=self.client_user)
        r2 = self.client_api.post(reverse("transaction-client-verify", kwargs={"transaction_id": tx.id}), {"approved": True}, format="json")
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        r3 = self.client_api.post(reverse("transaction-client-confirm", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.assertEqual(r3.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.statut, "terminee")
        self.assertTrue(tx.fin_confirmee)

    def test_workflow_demande_validation_admin(self):
        admin = User.objects.create_user(
            username="admin_srv",
            email="admin_srv@example.com",
            password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        tx = self._create_transaction_fixture()

        self.client_api.force_authenticate(user=self.fournisseur)
        self.client_api.post(reverse("transaction-fournisseur-work-done", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.client_api.force_authenticate(user=self.client_user)
        self.client_api.post(reverse("transaction-client-verify", kwargs={"transaction_id": tx.id}), {"approved": True}, format="json")
        r1 = self.client_api.post(reverse("transaction-request-admin-approval", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        self.client_api.force_authenticate(user=admin)
        r2 = self.client_api.post(
            reverse("transaction-admin-decision", kwargs={"transaction_id": tx.id}),
            {"decision": "accepter"},
            format="json",
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.validation_admin_statut, "acceptee")
        self.assertEqual(tx.statut, "terminee")

    def test_admin_decide_requires_pending_validation(self):
        admin = User.objects.create_user(
            username="admin_decide_chk",
            email="admin_decide_chk@example.com",
            password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        tx = self._create_transaction_fixture()
        self.client_api.force_authenticate(user=admin)
        r = self.client_api.post(
            reverse("transaction-admin-decision", kwargs={"transaction_id": tx.id}),
            {"decision": "accepter"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_finalize_closes_when_ready(self):
        admin = User.objects.create_user(
            username="admin_fin",
            email="admin_fin@example.com",
            password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        tx = self._create_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        self.client_api.post(reverse("transaction-fournisseur-work-done", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.client_api.force_authenticate(user=self.client_user)
        self.client_api.post(
            reverse("transaction-client-verify", kwargs={"transaction_id": tx.id}), {"approved": True}, format="json"
        )

        self.client_api.force_authenticate(user=admin)
        r = self.client_api.post(
            reverse("transaction-admin-finalize", kwargs={"transaction_id": tx.id}), {}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.statut, "terminee")
        self.assertTrue(tx.fin_confirmee)

    def test_admin_finalize_blocked_when_admin_validation_pending(self):
        admin = User.objects.create_user(
            username="admin_fin_blk",
            email="admin_fin_blk@example.com",
            password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        tx = self._create_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        self.client_api.post(reverse("transaction-fournisseur-work-done", kwargs={"transaction_id": tx.id}), {}, format="json")
        self.client_api.force_authenticate(user=self.client_user)
        self.client_api.post(
            reverse("transaction-client-verify", kwargs={"transaction_id": tx.id}), {"approved": True}, format="json"
        )
        self.client_api.post(reverse("transaction-request-admin-approval", kwargs={"transaction_id": tx.id}), {}, format="json")

        self.client_api.force_authenticate(user=admin)
        r = self.client_api.post(
            reverse("transaction-admin-finalize", kwargs={"transaction_id": tx.id}), {}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_workflow_devis_fournisseur_puis_acceptation_client(self):
        tx = self._create_quote_transaction_fixture()

        self.client_api.force_authenticate(user=self.fournisseur)
        r1 = self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "32000.00", "description": "Nettoyage + désinfection"},
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.devis_statut, "en_attente_client")

        self.client_api.force_authenticate(user=self.client_user)
        r2 = self.client_api.post(
            reverse("transaction-client-respond-devis", kwargs={"transaction_id": tx.id}),
            {"decision": "accepter"},
            format="json",
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.devis_statut, "accepte_client")
        self.assertEqual(tx.prix_final, Decimal("32000.00"))
        self.assertEqual(tx.statut, "acceptee")

    def test_devis_non_accepte_bloque_demarrage_travail(self):
        tx = self._create_quote_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        r = self.client_api.post(
            reverse("transaction-fournisseur-work-done", kwargs={"transaction_id": tx.id}),
            {},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_devis_rejet_client_repasse_en_rejete(self):
        tx = self._create_quote_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "40000.00"},
            format="json",
        )

        self.client_api.force_authenticate(user=self.client_user)
        r = self.client_api.post(
            reverse("transaction-client-respond-devis", kwargs={"transaction_id": tx.id}),
            {"decision": "rejeter"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        tx.refresh_from_db()
        self.assertEqual(tx.devis_statut, "rejete_client")
        self.assertIsNone(tx.prix_final)

    def test_devis_montant_invalide_refuse(self):
        tx = self._create_quote_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        r = self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "-1000"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_seul_le_client_peut_repondre_au_devis(self):
        tx = self._create_quote_transaction_fixture()
        self.client_api.force_authenticate(user=self.fournisseur)
        self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "40000.00"},
            format="json",
        )
        # Le fournisseur ne peut pas répondre à son propre devis.
        r = self.client_api.post(
            reverse("transaction-client-respond-devis", kwargs={"transaction_id": tx.id}),
            {"decision": "accepter"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    def test_client_ne_peut_pas_proposer_devis(self):
        tx = self._create_quote_transaction_fixture()
        self.client_api.force_authenticate(user=self.client_user)
        r = self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "40000.00"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    def test_propose_devis_refuse_si_collaboration_sans_devis(self):
        tx = self._create_transaction_fixture()  # forfait, mode_budget budget fixe
        self.client_api.force_authenticate(user=self.fournisseur)
        r = self.client_api.post(
            reverse("transaction-fournisseur-propose-devis", kwargs={"transaction_id": tx.id}),
            {"montant": "40000.00"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_repondre_devis_sans_devis_en_attente_refuse(self):
        tx = self._create_quote_transaction_fixture()  # devis_statut a_proposer
        self.client_api.force_authenticate(user=self.client_user)
        r = self.client_api.post(
            reverse("transaction-client-respond-devis", kwargs={"transaction_id": tx.id}),
            {"decision": "accepter"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


CATEGORIES_AVEC_QUESTIONS = [
    "Transport & Logistique",
    "Informatique & Digital",
    "BTP & Travaux",
    "Maintenance & Réparation",
    "Nettoyage & Hygiène",
    "Sécurité & Gardiennage",
    "Événementiel",
    "Comptabilité & Gestion",
    "Services à domicile",
]
CATEGORIES_SANS_QUESTIONS = [
    "Nettoyage & Entretien",
    "Coiffure & Beauté",
    "Securite",
]


class CreationParCategorieTests(TestCase):
    """Création de besoins et de prestations pour chaque catégorie de la plateforme."""

    def setUp(self):
        self.now = timezone.now()
        self.api = APIClient()
        self.client_user = User.objects.create_user(
            username="client_cat",
            email="client_cat@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
        )
        self.categories = {
            nom: CategorieService.objects.create(nom=nom)
            for nom in CATEGORIES_AVEC_QUESTIONS + CATEGORIES_SANS_QUESTIONS
        }

    @staticmethod
    def _answer(field):
        if field["type"] == "select":
            return field["options"][0]
        return f"Réponse test pour {field['key']}"

    def _exigences(self, nom, only_required=False):
        return {
            field["key"]: self._answer(field)
            for field in fields_for_category(nom)
            if field["required"] or not only_required
        }

    def _payload_besoin(self, nom, **overrides):
        types = service_types_for_category(nom)
        payload = {
            "categorie": self.categories[nom].id,
            "intitule": f"Besoin {nom}",
            "description": f"Description du besoin {nom}",
            "type_service": types[0] if types else nom,
            "exigences": self._exigences(nom),
            "lieu_intervention": "Lomé, Bè",
            "date_souhaitee": (self.now + timedelta(days=1)).isoformat(),
            "date_limite": (self.now + timedelta(days=7)).isoformat(),
            "urgence": "normale",
            "mode_budget": "budget_fixe",
            "budget": "50000.00",
        }
        payload.update(overrides)
        return payload

    def _post_besoin(self, payload):
        self.api.force_authenticate(user=self.client_user)
        return self.api.post(reverse("besoin-list-create"), payload, format="json")

    def _fournisseur_pour(self, nom, services):
        user = User.objects.create_user(
            username=f"fourn_{CategorieService.objects.get(nom=nom).id}",
            email=f"fourn_{CategorieService.objects.get(nom=nom).id}@example.com",
            password="TestPass123!!",
            type_utilisateur="fournisseur",
        )
        ProfileFournisseur.objects.update_or_create(
            user=user,
            defaults={"types_services_offerts": services, "zones_couverture": ["Lomé"]},
        )
        return user

    def _payload_prestation(self, nom, type_prestation):
        return {
            "categorie": self.categories[nom].id,
            "intitule": f"{type_prestation} - offre test",
            "description": f"Prestation {type_prestation} dans la catégorie {nom}",
            "type_prestation": type_prestation,
            "caracteristiques": {},
            "zones_intervention": ["Lomé"],
            "disponibilite_debut": (self.now + timedelta(hours=1)).isoformat(),
            "disponibilite_fin": (self.now + timedelta(days=30)).isoformat(),
            "mode_tarification": "forfait",
            "tarif_min": "10000.00",
            "tarif_max": "80000.00",
        }

    def test_chaque_categorie_configuree_expose_ses_questions(self):
        response = self.api.get(reverse("category-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data.get("results", response.data) if isinstance(response.data, dict) else response.data
        par_nom = {item["nom"]: item for item in data}
        for nom in CATEGORIES_AVEC_QUESTIONS:
            with self.subTest(categorie=nom):
                self.assertTrue(par_nom[nom]["champs_specifiques"])
                self.assertTrue(par_nom[nom]["types_service_suggeres"])
                self.assertTrue(required_fields_for_besoin_category(nom))
        for nom in CATEGORIES_SANS_QUESTIONS:
            with self.subTest(categorie=nom):
                self.assertEqual(par_nom[nom]["champs_specifiques"], [])

    def test_creation_besoin_complet_pour_chaque_categorie(self):
        for nom in CATEGORIES_AVEC_QUESTIONS + CATEGORIES_SANS_QUESTIONS:
            with self.subTest(categorie=nom):
                response = self._post_besoin(self._payload_besoin(nom))
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

                detail = self.api.get(reverse("besoin-detail", args=[response.data["id"]]))
                self.assertEqual(detail.status_code, status.HTTP_200_OK)
                labels = {item["key"]: item["label"] for item in detail.data["exigences_detail"]}
                for field in fields_for_category(nom):
                    self.assertEqual(labels.get(field["key"]), field["label"])

    def test_creation_besoin_avec_seulement_les_questions_obligatoires(self):
        for nom in CATEGORIES_AVEC_QUESTIONS:
            with self.subTest(categorie=nom):
                payload = self._payload_besoin(nom, exigences=self._exigences(nom, only_required=True))
                response = self._post_besoin(payload)
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_creation_besoin_pour_chaque_type_de_service_suggere(self):
        for nom in CATEGORIES_AVEC_QUESTIONS:
            for type_service in service_types_for_category(nom):
                with self.subTest(categorie=nom, type_service=type_service):
                    response = self._post_besoin(self._payload_besoin(nom, type_service=type_service))
                    self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_creation_besoin_sur_devis_pour_chaque_categorie(self):
        for nom in CATEGORIES_AVEC_QUESTIONS + CATEGORIES_SANS_QUESTIONS:
            with self.subTest(categorie=nom):
                payload = self._payload_besoin(nom, mode_budget="sur_devis", budget=None)
                response = self._post_besoin(payload)
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_question_obligatoire_manquante_refusee_avec_message_clair(self):
        for nom in CATEGORIES_AVEC_QUESTIONS:
            for field in fields_for_category(nom):
                if not field["required"]:
                    continue
                with self.subTest(categorie=nom, champ=field["key"]):
                    exigences = self._exigences(nom)
                    exigences[field["key"]] = "   "
                    response = self._post_besoin(self._payload_besoin(nom, exigences=exigences))
                    self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                    message = str(response.data["exigences"])
                    self.assertIn("Merci de répondre à", message)
                    self.assertIn(field["label"], message)

    def test_creation_prestation_pour_chaque_type_de_service(self):
        for nom in CATEGORIES_AVEC_QUESTIONS:
            types = service_types_for_category(nom)
            fournisseur = self._fournisseur_pour(nom, types)
            self.api.force_authenticate(user=fournisseur)
            for type_prestation in types:
                with self.subTest(categorie=nom, type_prestation=type_prestation):
                    response = self.api.post(
                        reverse("prestation-list-create"),
                        self._payload_prestation(nom, type_prestation),
                        format="json",
                    )
                    self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_chaque_categorie_expose_des_questions_fournisseur(self):
        response = self.api.get(reverse("category-list"))
        data = response.data.get("results", response.data) if isinstance(response.data, dict) else response.data
        for item in data:
            with self.subTest(categorie=item["nom"]):
                self.assertTrue(item["champs_prestation"])

    def test_prestation_precisions_affichees_avec_libelles(self):
        for nom in CATEGORIES_AVEC_QUESTIONS + CATEGORIES_SANS_QUESTIONS:
            with self.subTest(categorie=nom):
                types = service_types_for_category(nom) or [nom]
                fournisseur = self._fournisseur_pour(nom, types)
                self.api.force_authenticate(user=fournisseur)
                questions = prestation_fields_for_category(nom)
                payload = self._payload_prestation(nom, types[0])
                payload["caracteristiques"] = {q["key"]: self._answer(q) for q in questions}
                payload["disponibilite_fin"] = None
                response = self.api.post(reverse("prestation-list-create"), payload, format="json")
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

                detail = self.api.get(reverse("prestation-detail", args=[response.data["id"]]))
                labels = {item["key"]: item["label"] for item in detail.data["caracteristiques_detail"]}
                for q in questions:
                    self.assertEqual(labels.get(q["key"]), q["label"])

    def test_prestation_dates_et_prix_incoherents_refuses(self):
        nom = "BTP & Travaux"
        fournisseur = self._fournisseur_pour(nom, ["Plomberie"])
        self.api.force_authenticate(user=fournisseur)

        payload = self._payload_prestation(nom, "Plomberie")
        payload["disponibilite_fin"] = (self.now - timedelta(days=1)).isoformat()
        response = self.api.post(reverse("prestation-list-create"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("disponibilite_fin", response.data)

        payload = self._payload_prestation(nom, "Plomberie")
        payload["tarif_min"], payload["tarif_max"] = "90000.00", "10000.00"
        response = self.api.post(reverse("prestation-list-create"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("tarif_max", response.data)

    def test_creation_prestation_categories_sans_questions(self):
        for nom in CATEGORIES_SANS_QUESTIONS:
            with self.subTest(categorie=nom):
                fournisseur = self._fournisseur_pour(nom, [nom])
                self.api.force_authenticate(user=fournisseur)
                response = self.api.post(
                    reverse("prestation-list-create"),
                    self._payload_prestation(nom, nom),
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)


class AdminPremiumTests(TestCase):
    """Activation/désactivation du statut Premium client par l'administrateur."""

    def setUp(self):
        self.api = APIClient()
        self.admin = User.objects.create_user(
            username="admin_premium",
            email="admin_premium@example.com",
            password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        self.client_user = User.objects.create_user(
            username="client_premium_admin",
            email="client_premium_admin@example.com",
            password="TestPass123!!",
            type_utilisateur="client",
        )
        ProfileClient.objects.get_or_create(user=self.client_user)

    def _detail_url(self):
        return reverse("admin-user-detail", kwargs={"pk": self.client_user.id})

    def test_admin_active_le_premium_client(self):
        self.api.force_authenticate(user=self.admin)
        response = self.api.patch(
            self._detail_url(),
            {"client_abonnement_type": "premium", "client_abonnement_actif": True},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data.get("client_matching_self_service"))

        profile = ProfileClient.objects.get(user=self.client_user)
        self.assertEqual(profile.abonnement_type, "premium")
        self.assertTrue(profile.abonnement_actif)
        self.assertTrue(profile.can_self_launch_matching())

    def test_admin_desactive_le_premium_client(self):
        profile = ProfileClient.objects.get(user=self.client_user)
        profile.abonnement_type = "premium"
        profile.abonnement_actif = True
        profile.save()

        self.api.force_authenticate(user=self.admin)
        response = self.api.patch(
            self._detail_url(),
            {"client_abonnement_actif": False},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data.get("client_matching_self_service"))
        profile.refresh_from_db()
        self.assertFalse(profile.can_self_launch_matching())

    def test_client_ne_peut_pas_modifier_le_premium(self):
        self.api.force_authenticate(user=self.client_user)
        response = self.api.patch(
            self._detail_url(),
            {"client_abonnement_type": "premium", "client_abonnement_actif": True},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        profile = ProfileClient.objects.get(user=self.client_user)
        self.assertFalse(profile.can_self_launch_matching())


class CategoriesSuperAdminTests(TestCase):
    """Le super admin définit catégories, types et précisions ; clients et fournisseurs les utilisent."""

    def setUp(self):
        self.now = timezone.now()
        self.api = APIClient()
        self.super_admin = User.objects.create_user(
            username="super_cat", email="super_cat@example.com", password="TestPass123!!",
            type_utilisateur="super_admin",
        )
        self.admin = User.objects.create_user(
            username="admin_cat", email="admin_cat@example.com", password="TestPass123!!",
            type_utilisateur="administrateur",
        )
        self.client_user = User.objects.create_user(
            username="client_cat2", email="client_cat2@example.com", password="TestPass123!!",
            type_utilisateur="client",
        )
        self.fournisseur = User.objects.create_user(
            username="fourn_cat2", email="fourn_cat2@example.com", password="TestPass123!!",
            type_utilisateur="fournisseur",
        )
        ProfileFournisseur.objects.update_or_create(
            user=self.fournisseur,
            defaults={"types_services_offerts": ["Élevage de volaille"], "zones_couverture": ["Lomé"]},
        )

    def _creer_categorie_agriculture(self):
        self.api.force_authenticate(user=self.super_admin)
        response = self.api.post(reverse("admin-categories"), {"nom": "Agriculture"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        cat_id = response.data["id"]
        for nom in ("Élevage de volaille", "Labour"):
            r = self.api.post(reverse("admin-subcategories"), {"categorie": cat_id, "nom": nom}, format="json")
            self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        r = self.api.post(
            reverse("admin-champs"),
            {
                "categorie": cat_id, "cible": "besoin", "libelle": "Combien d'animaux ?",
                "type_champ": "text", "obligatoire": True, "exemple": "Ex. 200 poulets",
            },
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        self.assertEqual(r.data["cle"], "combien_danimaux")
        r = self.api.post(
            reverse("admin-champs"),
            {
                "categorie": cat_id, "cible": "prestation", "libelle": "Avez-vous un vétérinaire ?",
                "type_champ": "select", "options": ["Oui", "Non", " oui "], "obligatoire": True,
            },
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        self.assertEqual(r.data["options"], ["Oui", "Non"])
        self.api.force_authenticate(user=None)
        return cat_id

    def _prestation(self, cat_id, type_prestation, caracteristiques):
        return {
            "categorie": cat_id, "intitule": "Élevage", "description": "Élevage de poulets",
            "type_prestation": type_prestation, "caracteristiques": caracteristiques,
            "zones_intervention": ["Lomé"], "disponibilite_debut": self.now.isoformat(),
            "mode_tarification": "devis",
        }

    def _besoin(self, cat_id, type_service, exigences):
        return {
            "categorie": cat_id, "intitule": "Poulets", "description": "Besoin d'un éleveur",
            "type_service": type_service, "exigences": exigences, "lieu_intervention": "Lomé",
            "date_souhaitee": self.now.isoformat(), "date_limite": (self.now + timedelta(days=5)).isoformat(),
            "mode_budget": "sur_devis",
        }

    def test_nouvelle_categorie_visible_par_clients_et_fournisseurs(self):
        cat_id = self._creer_categorie_agriculture()
        response = self.api.get(reverse("category-list"))
        data = response.data.get("results", response.data) if isinstance(response.data, dict) else response.data
        agriculture = next(c for c in data if c["id"] == cat_id)
        self.assertEqual(agriculture["types_service_suggeres"], ["Élevage de volaille", "Labour"])
        self.assertEqual(agriculture["champs_specifiques"][0]["label"], "Combien d'animaux ?")
        self.assertTrue(agriculture["champs_specifiques"][0]["required"])
        prestation_keys = [c["key"] for c in agriculture["champs_prestation"]]
        # Questions fournisseur génériques ajoutées à la création + celle du super admin.
        self.assertIn("experience", prestation_keys)
        self.assertIn("avez_vous_un_veterinaire", prestation_keys)

    def test_admin_lit_mais_ne_modifie_pas(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.admin)
        self.assertEqual(self.api.get(reverse("admin-categories")).status_code, status.HTTP_200_OK)
        for url, payload in (
            (reverse("admin-categories"), {"nom": "Pêche"}),
            (reverse("admin-subcategories"), {"categorie": cat_id, "nom": "Pisciculture"}),
            (reverse("admin-champs"), {"categorie": cat_id, "cible": "besoin", "libelle": "Q ?"}),
        ):
            with self.subTest(url=url):
                self.assertEqual(self.api.post(url, payload, format="json").status_code, status.HTTP_403_FORBIDDEN)
        response = self.api.patch(reverse("admin-category-detail", args=[cat_id]), {"nom": "X"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_prestation_doit_suivre_la_liste_du_super_admin(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.fournisseur)
        url = reverse("prestation-list-create")

        hors_liste = self.api.post(url, self._prestation(cat_id, "Élevage de chèvres", {"avez_vous_un_veterinaire": "Oui"}), format="json")
        self.assertEqual(hors_liste.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("type_prestation", hors_liste.data)

        sans_reponse = self.api.post(url, self._prestation(cat_id, "Élevage de volaille", {}), format="json")
        self.assertEqual(sans_reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Avez-vous un vétérinaire ?", str(sans_reponse.data["caracteristiques"]))

        ok = self.api.post(url, self._prestation(cat_id, "élevage DE volaille", {"avez_vous_un_veterinaire": "Oui"}), format="json")
        self.assertEqual(ok.status_code, status.HTTP_201_CREATED, ok.data)
        prestation = Prestation.objects.get(pk=ok.data["id"])
        self.assertEqual(prestation.type_prestation, "Élevage de volaille")
        self.assertEqual(prestation.sous_categorie.nom, "Élevage de volaille")

    def test_client_peut_choisir_dans_la_liste_ou_autre(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.client_user)
        url = reverse("besoin-list-create")

        manquant = self.api.post(url, self._besoin(cat_id, "Labour", {}), format="json")
        self.assertEqual(manquant.status_code, status.HTTP_400_BAD_REQUEST)

        liste = self.api.post(url, self._besoin(cat_id, "labour", {"combien_danimaux": "0"}), format="json")
        self.assertEqual(liste.status_code, status.HTTP_201_CREATED, liste.data)
        besoin = Besoin.objects.get(pk=liste.data["id"])
        self.assertEqual((besoin.type_service, besoin.sous_categorie.nom), ("Labour", "Labour"))

        autre = self.api.post(url, self._besoin(cat_id, "Apiculture", {"combien_danimaux": "3 ruches"}), format="json")
        self.assertEqual(autre.status_code, status.HTTP_201_CREATED, autre.data)
        besoin = Besoin.objects.get(pk=autre.data["id"])
        self.assertEqual((besoin.type_service, besoin.sous_categorie), ("Apiculture", None))

    def test_question_desactivee_garde_son_libelle_sur_les_anciens_besoins(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.client_user)
        created = self.api.post(
            reverse("besoin-list-create"),
            self._besoin(cat_id, "Labour", {"combien_danimaux": "10"}),
            format="json",
        )
        champ = ChampCategorie.objects.get(categorie_id=cat_id, cle="combien_danimaux")
        self.api.force_authenticate(user=self.super_admin)
        r = self.api.patch(reverse("admin-champ-detail", args=[champ.id]), {"est_active": False}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK, r.data)

        self.api.force_authenticate(user=self.client_user)
        detail = self.api.get(reverse("besoin-detail", args=[created.data["id"]]))
        self.assertEqual(detail.data["exigences_detail"][0]["label"], "Combien d'animaux ?")
        sans_question = self.api.post(reverse("besoin-list-create"), self._besoin(cat_id, "Labour", {}), format="json")
        self.assertEqual(sans_question.status_code, status.HTTP_201_CREATED, sans_question.data)

    def test_suppression_refusee_si_utilisee_et_reordonnancement(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.client_user)
        self.api.post(reverse("besoin-list-create"), self._besoin(cat_id, "Labour", {"combien_danimaux": "1"}), format="json")

        self.api.force_authenticate(user=self.super_admin)
        labour = SousCategorieService.objects.get(categorie_id=cat_id, nom="Labour")
        r = self.api.delete(reverse("admin-subcategory-detail", args=[labour.id]))
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        r = self.api.delete(reverse("admin-category-detail", args=[cat_id]))
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

        volaille = SousCategorieService.objects.get(categorie_id=cat_id, nom="Élevage de volaille")
        r = self.api.post(reverse("admin-category-reorder"), {"type": "types", "ids": [labour.id, volaille.id]}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK, r.data)
        self.assertEqual(service_type_names(CategorieService.objects.get(pk=cat_id)), ["Labour", "Élevage de volaille"])

    def test_doublons_refuses(self):
        cat_id = self._creer_categorie_agriculture()
        self.api.force_authenticate(user=self.super_admin)
        r = self.api.post(reverse("admin-categories"), {"nom": "  agriculture "}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        r = self.api.post(reverse("admin-subcategories"), {"categorie": cat_id, "nom": "LABOUR"}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        r = self.api.post(
            reverse("admin-champs"),
            {"categorie": cat_id, "cible": "besoin", "libelle": "Race ?", "type_champ": "select", "options": ["Locale"]},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
