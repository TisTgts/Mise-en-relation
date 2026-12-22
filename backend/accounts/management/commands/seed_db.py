"""
Peuple la base avec un jeu de démonstration réaliste pour le pays actif.

Les données viennent de accounts/data/seed_business_data.py :
1 super administrateur, 2 administrateurs, puis 2 prestataires et 2 clients dans
chacune des deux villes principales du pays (pays/<code>.json), avec des besoins
à tous les stades, des devis, des messages et des avis.

Usage:
  python manage.py seed_db              # remplit une base vide
  python manage.py seed_db --reset      # supprime db.sqlite3 (ou vide PostgreSQL), migrate, puis peuple
"""
from datetime import datetime, time, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.utils import timezone

from accounts.data.seed_business_data import CATEGORIES, PRIX_PREMIUM, get_seed_dataset
from accounts.models import ProfileClient, ProfileFournisseur, User
from payments.models import Paiement, PlanAbonnement
from services.avis_utils import recalculate_fournisseur_rating
from services.models import (
    Avis,
    Besoin,
    CategorieService,
    Message,
    Prestation,
    SousCategorieService,
    TransactionService,
)


def _ensure_user(spec, utype, password, joined):
    user, _ = User.objects.get_or_create(
        username=spec["username"],
        defaults={"email": spec["email"], "type_utilisateur": utype},
    )
    user.set_password(password)
    user.email = spec["email"]
    user.type_utilisateur = utype
    user.first_name = spec["first_name"]
    user.last_name = spec["last_name"]
    user.telephone = spec["telephone"]
    user.is_active = True
    is_admin_type = utype in User.ADMIN_TYPES
    user.est_verifie = True
    user.telephone_verifie = not is_admin_type
    user.is_staff = is_admin_type
    user.is_superuser = utype == "super_admin"
    user.date_joined = joined
    user.save()
    return user


def _backdate(obj, when):
    type(obj).objects.filter(pk=obj.pk).update(created_at=when)


class Command(BaseCommand):
    help = (
        "Peuple la base avec un jeu de démonstration réaliste pour le pays actif "
        "(1 super admin, 2 admins, 2 prestataires et 2 clients par ville principale)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Supprime le fichier SQLite (ou vide PostgreSQL), réapplique les migrations puis insère les données.",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Peuple même si des utilisateurs existent déjà (mise à jour des comptes de démonstration).",
        )

    def handle(self, *args, **options):
        try:
            dataset = get_seed_dataset()
        except KeyError as exc:
            raise CommandError(f"Pas de données de démonstration pour le pays « {exc.args[0]} ».") from exc

        if options["reset"]:
            self._reset_database()

        if User.objects.exists() and not options["force"] and not options["reset"]:
            self.stdout.write(
                self.style.WARNING("La base contient déjà des utilisateurs. Utilisez --reset ou --force.")
            )
            return

        with transaction.atomic():
            self._seed(dataset)
        self._report(dataset)

    def _reset_database(self):
        engine = settings.DATABASES["default"]["ENGINE"]
        if engine == "django.db.backends.sqlite3":
            db_path = Path(settings.DATABASES["default"]["NAME"])
            connection.close()
            if db_path.exists():
                try:
                    db_path.unlink()
                except PermissionError:
                    self.stderr.write(
                        self.style.ERROR(
                            "Impossible de supprimer db.sqlite3 (fichier utilisé). "
                            "Arrêtez le serveur Django (runserver) et réessayez."
                        )
                    )
                    raise SystemExit(1)
                self.stdout.write(self.style.SUCCESS(f"Fichier supprimé : {db_path}"))
            call_command("migrate", interactive=False, verbosity=1)
            self.stdout.write(self.style.SUCCESS("Migrations appliquées."))
            return

        if not settings.DEBUG:
            self.stdout.write(
                self.style.WARNING(
                    "ATTENTION : --reset efface TOUTES les données PostgreSQL "
                    "(utilisateurs, besoins, transactions, paiements)."
                )
            )
        connection.close()
        call_command("flush", interactive=False, verbosity=1)
        self.stdout.write(self.style.SUCCESS("Base PostgreSQL vidée (flush)."))

    # ------------------------------------------------------------------ données

    def _seed(self, data):
        now = timezone.now()
        password = data["password"]
        lancement = now - timedelta(days=90)

        subs = self._seed_categories()

        for i, spec in enumerate(data["staff"]):
            _ensure_user(spec, spec["type_utilisateur"], password, lancement + timedelta(days=i))

        fournisseurs = {}
        for i, spec in enumerate(data["fournisseurs"]):
            user = _ensure_user(spec, "fournisseur", password, lancement + timedelta(days=5 + i * 3))
            self._seed_fournisseur(user, spec, subs, now)
            fournisseurs[spec["key"]] = user

        for i, spec in enumerate(data["clients"]):
            user = _ensure_user(spec, "client", password, lancement + timedelta(days=15 + i * 4))
            self._seed_client(user, spec, subs, fournisseurs, now)

        for user in fournisseurs.values():
            recalculate_fournisseur_rating(user.pk)

        self._seed_premium(data, now)

    def _seed_categories(self):
        subs = {}
        for nom, meta in CATEGORIES.items():
            categorie, _ = CategorieService.objects.get_or_create(
                nom=nom, defaults={"description": meta["description"]}
            )
            categorie.description = meta["description"]
            categorie.est_active = True
            categorie.save(update_fields=["description", "est_active"])
            for ordre, (sub_nom, sub_desc) in enumerate(meta["sous_categories"].items(), start=1):
                sub, _ = SousCategorieService.objects.get_or_create(categorie=categorie, nom=sub_nom)
                sub.description = sub_desc
                sub.ordre = ordre
                sub.est_active = True
                sub.save(update_fields=["description", "ordre", "est_active"])
                subs[sub_nom] = sub
        return subs

    def _seed_fournisseur(self, user, spec, subs, now):
        today = now.date()
        premium = spec["abonnement_type"] == "premium"
        ProfileFournisseur.objects.update_or_create(
            user=user,
            defaults={
                "raison_sociale": spec["raison_sociale"],
                "types_services_offerts": [p["sous_categorie"] for p in spec["prestations"]],
                "zones_couverture": spec["zones"],
                "annees_experience": spec["annees_experience"],
                "certifications": spec["certifications"],
                "assurance_valide": True,
                "disponibilites": spec["disponibilites"],
                "tarif_horaire": spec["tarif_horaire"],
                "emplacement": spec["emplacement"],
                "abonnement_type": spec["abonnement_type"],
                "abonnement_actif": True,
                "abonnement_debut": today - timedelta(days=60) if premium else None,
                "abonnement_fin": today + timedelta(days=305) if premium else None,
            },
        )
        for p in spec["prestations"]:
            sub = subs[p["sous_categorie"]]
            prestation, _ = Prestation.objects.update_or_create(
                fournisseur=user,
                intitule=p["intitule"],
                defaults={
                    "categorie": sub.categorie,
                    "sous_categorie": sub,
                    "description": p["description"],
                    "type_prestation": sub.nom,
                    "caracteristiques": p["caracteristiques"],
                    "zones_intervention": spec["zones"],
                    "disponibilite_debut": now - timedelta(days=60),
                    "disponibilite_fin": now + timedelta(days=300),
                    "mode_tarification": p["mode_tarification"],
                    "tarif_min": p["tarif_min"],
                    "tarif_max": p["tarif_max"],
                    "statut": "active",
                },
            )
            _backdate(prestation, now - timedelta(days=60))

    def _seed_client(self, user, spec, subs, fournisseurs, now):
        today = now.date()
        premium = spec["abonnement_type"] == "premium"
        ProfileClient.objects.update_or_create(
            user=user,
            defaults={
                "raison_sociale": spec["raison_sociale"],
                "secteur_activite": spec["secteur_activite"],
                "taille_entreprise": spec["taille_entreprise"],
                "besoins_services": sorted({b["sous_categorie"] for b in spec["besoins"]}),
                "fournisseurs_preferes": [],
                "plage_budget": spec["plage_budget"],
                "frequence_besoins": spec["frequence_besoins"],
                "contact_principal": user.get_full_name(),
                "mode_paiement_preferes": spec["mode_paiement_preferes"],
                "emplacement": spec["emplacement"],
                "abonnement_type": spec["abonnement_type"],
                "abonnement_actif": premium,
                "abonnement_debut": today - timedelta(days=30) if premium else None,
                "abonnement_fin": today + timedelta(days=335) if premium else None,
            },
        )
        for b in spec["besoins"]:
            sub = subs[b["sous_categorie"]]
            cree_le = now - timedelta(days=b["il_y_a_jours"])
            if b["statut"] == "ouverte":
                souhaitee = now + timedelta(days=7)
            else:
                souhaitee = cree_le + timedelta(days=2)
            besoin, _ = Besoin.objects.update_or_create(
                client=user,
                intitule=b["intitule"],
                defaults={
                    "categorie": sub.categorie,
                    "sous_categorie": sub,
                    "description": b["description"],
                    "type_service": sub.nom,
                    "exigences": b["exigences"],
                    "lieu_intervention": b["lieu"],
                    "date_souhaitee": souhaitee,
                    "date_limite": souhaitee + timedelta(days=14),
                    "urgence": b["urgence"],
                    "mode_budget": b["mode_budget"],
                    "budget": b["budget"],
                    "flexible": b["flexible"],
                    "statut": b["statut"],
                },
            )
            _backdate(besoin, cree_le)
            if b.get("transaction"):
                self._seed_transaction(besoin, b["transaction"], fournisseurs, cree_le, now)

    def _seed_transaction(self, besoin, spec, fournisseurs, cree_le, now):
        fournisseur = fournisseurs[spec["fournisseur"]]
        prestation = Prestation.objects.get(fournisseur=fournisseur, intitule=spec["prestation"])
        client = besoin.client
        etape = spec["etape"]
        debut = cree_le + timedelta(days=1)
        sur_devis = besoin.mode_budget == "sur_devis"

        values = {
            "fournisseur": fournisseur,
            "client": client,
            "prix_final": spec.get("prix"),
            "devis_statut": "non_requis",
            "devis_montant_propose": None,
            "devis_description": "",
            "devis_date_proposition": None,
            "devis_date_reponse_client": None,
            "devis_propose_par": None,
            "statut": "en_attente",
            "debut_confirme": False,
            "fin_confirmee": False,
            "heure_debut": None,
            "heure_fin": None,
            "travail_fournisseur_termine": False,
            "travail_fournisseur_date": None,
            "verification_client_effectuee": False,
            "verification_client_validee": False,
            "verification_client_date": None,
            "notes": "",
        }
        if sur_devis:
            values.update({
                "devis_statut": "en_attente_client" if etape == "devis_en_attente" else "accepte_client",
                "devis_montant_propose": spec.get("devis") or spec.get("prix"),
                "devis_description": spec.get("devis_description", ""),
                "devis_date_proposition": debut + timedelta(hours=20),
                "devis_propose_par": fournisseur,
            })
        if etape in ("en_cours", "terminee"):
            values.update({
                "statut": "en_cours",
                "debut_confirme": True,
                "heure_debut": debut + timedelta(days=1),
                "notes": "Intervention démarrée, le client suit l'avancement par messages.",
            })
        if etape == "terminee":
            fin = debut + timedelta(days=3)
            values.update({
                "statut": "terminee",
                "fin_confirmee": True,
                "heure_fin": fin,
                "travail_fournisseur_termine": True,
                "travail_fournisseur_date": fin,
                "verification_client_effectuee": True,
                "verification_client_validee": True,
                "verification_client_date": fin + timedelta(hours=6),
                "notes": "Travail terminé et validé par le client.",
            })

        tx, _ = TransactionService.objects.update_or_create(
            prestation=prestation, besoin=besoin, defaults=values
        )
        _backdate(tx, debut)

        Message.objects.filter(transaction=tx).delete()
        roles = {"client": (client, fournisseur), "fournisseur": (fournisseur, client)}
        derniers = len(spec.get("messages", [])) - 1
        for i, (role, texte) in enumerate(spec.get("messages", [])):
            expediteur, destinataire = roles[role]
            envoye = min(debut + timedelta(hours=3 + i * 5), now - timedelta(minutes=30))
            msg = Message.objects.create(
                expediteur=expediteur,
                destinataire=destinataire,
                transaction=tx,
                sujet=besoin.intitule,
                contenu=texte,
                lu=i < derniers or etape == "terminee",
            )
            _backdate(msg, envoye)

        if spec.get("avis"):
            note, commentaire = spec["avis"]
            avis, _ = Avis.objects.update_or_create(
                transaction=tx,
                defaults={
                    "auteur": client,
                    "fournisseur": fournisseur,
                    "note": note,
                    "commentaire": commentaire,
                },
            )
            _backdate(avis, values["verification_client_date"] + timedelta(hours=2))

    def _seed_premium(self, data, now):
        # Le paiement en ligne passe par Orange Money Burkina : ailleurs les formules
        # restent hors vente et le Premium est attribué par un administrateur.
        vente_en_ligne = data["code"] == "bf"
        plans = {}
        for cible, prix in PRIX_PREMIUM.items():
            plan = PlanAbonnement.objects.filter(cible=cible).order_by("ordre", "id").first()
            if plan is None:
                continue
            plan.prix = prix
            plan.actif = vente_en_ligne
            plan.save(update_fields=["prix", "actif", "updated_at"])
            plans[cible] = plan

        if not vente_en_ligne:
            return

        comptes = [
            (User.objects.get(username=s["username"]), "fournisseur", s)
            for s in data["fournisseurs"] if s["abonnement_type"] == "premium"
        ] + [
            (User.objects.get(username=s["username"]), "client", s)
            for s in data["clients"] if s["abonnement_type"] == "premium"
        ]
        for user, cible, spec in comptes:
            plan = plans.get(cible)
            if plan is None:
                continue
            profile = user.profile_fournisseur if cible == "fournisseur" else user.profile_client
            paiement, _ = Paiement.objects.update_or_create(
                reference=f"DEMO-{user.username.upper()}"[:40],
                defaults={
                    "user": user,
                    "plan": plan,
                    "moyen": "orange_money",
                    "montant": plan.prix,
                    "duree_mois": plan.duree_mois,
                    "telephone": spec["telephone"].replace(" ", ""),
                    "statut": Paiement.STATUT_REUSSI,
                    "operateur_transaction_id": f"OM{user.pk:06d}",
                    "operateur_message": "Paiement de démonstration",
                    "periode_debut": profile.abonnement_debut,
                    "periode_fin": profile.abonnement_fin,
                },
            )
            Paiement.objects.filter(pk=paiement.pk).update(
                created_at=timezone.make_aware(datetime.combine(profile.abonnement_debut, time(10, 0)))
            )

    # ------------------------------------------------------------------ résumé

    def _report(self, data):
        self.stdout.write(self.style.SUCCESS(
            f"Données de démonstration insérées pour {data['pays']} ({', '.join(data['villes'])})."
        ))
        self.stdout.write(f"Mot de passe de tous les comptes : {data['password']}")
        for spec in data["staff"]:
            self.stdout.write(f"  {spec['type_utilisateur']:<15} {spec['email']:<26} {spec['first_name']} {spec['last_name']}")
        for role, rows in (("fournisseur", data["fournisseurs"]), ("client", data["clients"])):
            for spec in rows:
                societe = spec["raison_sociale"] or "particulier"
                self.stdout.write(
                    f"  {role:<15} {spec['email']:<26} {spec['first_name']} {spec['last_name']}"
                    f" ({societe}, {spec['emplacement']['ville']})"
                )
        self.stdout.write(
            f"Catégories : {CategorieService.objects.count()} · "
            f"Prestations : {Prestation.objects.count()} · "
            f"Besoins : {Besoin.objects.count()} · "
            f"Transactions : {TransactionService.objects.count()} · "
            f"Messages : {Message.objects.count()} · "
            f"Avis : {Avis.objects.count()} · "
            f"Paiements : {Paiement.objects.count()}"
        )
