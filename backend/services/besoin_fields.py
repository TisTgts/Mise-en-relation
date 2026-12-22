"""Modèle par défaut des types de service et des questions posées au client.

Ces données ne servent qu'à remplir la base (migration, nouvelle catégorie au nom connu) :
ensuite le super admin les gère (SousCategorieService, ChampCategorie) et la lecture
passe par category_config.
Les exemples peuvent utiliser le pays actif : {ville1}, {ville2}, {mobile_money}.
"""
from .taxonomy import normalize_text

BESOIN_CATEGORY_FIELDS = {
    "transport & logistique": {
        "types_service": [
            "Livraison en ville",
            "Transport entre villes",
            "Déménagement",
            "Transport de marchandises",
            "Enlèvement au port / à la douane",
            "Location camion avec chauffeur",
        ],
        "champs": [
            {
                "key": "type_marchandise",
                "label": "Qu'est-ce qu'il faut transporter ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. sacs de ciment, vivres (maïs, riz), meubles, colis, marchandises de boutique",
            },
            {
                "key": "volume_estime",
                "label": "Quelle quantité ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. 40 sacs de 50 kg, une chambre-salon, 20 cartons, 1 conteneur 20 pieds",
                "help": "Une estimation suffit.",
            },
            {
                "key": "trajet",
                "label": "Départ et arrivée",
                "type": "text",
                "placeholder": "Ex. {ville1} (grand marché) → {ville2}",
            },
            {
                "key": "vehicule_adapte",
                "label": "Quel véhicule ?",
                "type": "select",
                "options": [
                    "Moto (petits colis)",
                    "Tricycle",
                    "Bâchée / pick-up",
                    "Camion",
                    "Gros porteur",
                    "Je ne sais pas, conseillez-moi",
                ],
            },
            {
                "key": "manutention",
                "label": "Faut-il des bras pour charger ?",
                "type": "select",
                "options": [
                    "Oui, chargement et déchargement",
                    "Chargement seulement",
                    "Non, je m'en occupe",
                ],
            },
        ],
    },
    "informatique & digital": {
        "types_service": [
            "Réparation ordinateur / imprimante",
            "Installation réseau / Wi-Fi",
            "Site internet",
            "Page Facebook / WhatsApp Business",
            "Logiciel de gestion (caisse, stock)",
            "Formation informatique",
        ],
        "champs": [
            {
                "key": "structure",
                "label": "C'est pour qui ?",
                "type": "select",
                "required": True,
                "options": [
                    "Particulier",
                    "Boutique / commerce",
                    "École / centre de formation",
                    "Clinique / pharmacie",
                    "Entreprise / PME",
                    "ONG / association",
                    "Administration",
                ],
            },
            {
                "key": "objectif",
                "label": "Qu'est-ce que vous voulez obtenir ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. réparer un ordinateur qui ne s'allume plus, créer un site pour ma boutique, installer le Wi-Fi au bureau",
            },
            {
                "key": "materiel_existant",
                "label": "Matériel déjà en place",
                "type": "text",
                "placeholder": "Ex. 3 ordinateurs, 1 imprimante, connexion box ou clé 4G",
            },
            {
                "key": "paiement_mobile",
                "label": "Paiement Mobile Money à prévoir ?",
                "type": "select",
                "options": ["Oui", "Non", "Pas concerné"],
                "help": "Ex. {mobile_money}",
            },
            {
                "key": "accompagnement",
                "label": "Suivi après l'intervention",
                "type": "select",
                "options": [
                    "Pas besoin",
                    "Formation à l'utilisation",
                    "Suivi pendant 1 mois",
                    "Contrat de maintenance",
                ],
            },
        ],
    },
    "btp & travaux": {
        "types_service": [
            "Maçonnerie / construction",
            "Plomberie",
            "Électricité bâtiment",
            "Carrelage / peinture",
            "Forage / puits",
            "Installation solaire",
            "Fosse septique / assainissement",
        ],
        "champs": [
            {
                "key": "stade_chantier",
                "label": "Où en est le chantier ?",
                "type": "select",
                "required": True,
                "options": [
                    "Terrain nu",
                    "Fondations faites",
                    "Élévation en cours",
                    "Gros œuvre terminé (finitions à faire)",
                    "Bâtiment déjà habité",
                ],
            },
            {
                "key": "materiaux_fournis_par",
                "label": "Qui achète les matériaux ?",
                "type": "select",
                "required": True,
                "options": ["Moi (le client)", "Le prestataire", "À discuter"],
            },
            {
                "key": "dimension",
                "label": "Taille des travaux",
                "type": "text",
                "placeholder": "Ex. villa 3 chambres, mur de clôture de 40 m, une salle de bain, lot de 600 m²",
            },
            {
                "key": "acces_eau_electricite",
                "label": "Eau et électricité sur place ?",
                "type": "select",
                "options": [
                    "Oui, les deux",
                    "Eau seulement",
                    "Électricité seulement",
                    "Ni l'un ni l'autre",
                ],
            },
            {
                "key": "papiers_terrain",
                "label": "Papiers du terrain / permis de construire",
                "type": "select",
                "options": ["En règle", "En cours", "Pas nécessaire / je ne sais pas"],
            },
        ],
    },
    "maintenance & reparation": {
        "types_service": [
            "Climatisation / froid",
            "Électroménager (frigo, congélateur, TV)",
            "Groupe électrogène",
            "Panneaux solaires / batteries",
            "Moto / véhicule",
            "Téléphone / tablette",
            "Contrat d'entretien",
        ],
        "champs": [
            {
                "key": "equipement_concerne",
                "label": "Quel appareil ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. climatiseur split, congélateur, groupe électrogène, kit solaire, moto",
            },
            {
                "key": "panne_constatee",
                "label": "Quel est le problème ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. ne refroidit plus, fait du bruit, ne démarre pas, la batterie se vide vite",
            },
            {
                "key": "marque_modele",
                "label": "Marque (si vous la connaissez)",
                "type": "text",
                "placeholder": "Ex. Samsung, LG, Haier, Nasco",
            },
            {
                "key": "lieu_reparation",
                "label": "Où faire la réparation ?",
                "type": "select",
                "options": [
                    "Chez moi / sur place",
                    "Je peux apporter l'appareil à l'atelier",
                    "Peu importe",
                ],
            },
            {
                "key": "frequence_intervention",
                "label": "Intervention",
                "type": "select",
                "options": [
                    "Une seule fois",
                    "Entretien tous les mois",
                    "Entretien tous les 3 mois",
                    "Entretien 2 fois par an",
                ],
            },
        ],
    },
    "nettoyage & hygiene": {
        "types_service": [
            "Nettoyage de bureaux / magasins",
            "Nettoyage après chantier",
            "Désinsectisation / dératisation",
            "Vidange de fosse septique",
            "Entretien de cour et jardin",
        ],
        "champs": [
            {
                "key": "type_local",
                "label": "Quel type de lieu ?",
                "type": "select",
                "required": True,
                "options": [
                    "Maison / villa",
                    "Bureau",
                    "Boutique / magasin",
                    "Hôtel / restaurant",
                    "École / clinique",
                    "Chantier",
                ],
            },
            {
                "key": "surface",
                "label": "Surface ou nombre de pièces",
                "type": "text",
                "placeholder": "Ex. 120 m², 6 bureaux, villa 4 chambres",
            },
            {
                "key": "frequence",
                "label": "À quelle fréquence ?",
                "type": "select",
                "options": ["Une seule fois", "Chaque semaine", "Chaque mois", "Tous les jours ouvrables"],
            },
            {
                "key": "produits",
                "label": "Produits et matériel",
                "type": "select",
                "options": ["Fournis par le prestataire", "Je les fournis", "À discuter"],
            },
        ],
    },
    "securite & gardiennage": {
        "types_service": [
            "Gardiennage",
            "Vidéosurveillance",
            "Alarme / clôture électrique",
            "Sécurité d'événement",
        ],
        "champs": [
            {
                "key": "site",
                "label": "Quel lieu faut-il protéger ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. villa, magasin de marchandises, hôtel, chantier",
            },
            {
                "key": "horaires",
                "label": "Quand ?",
                "type": "select",
                "options": ["Le jour", "La nuit", "24 h/24"],
            },
            {
                "key": "effectif",
                "label": "Nombre d'agents ou de caméras",
                "type": "text",
                "placeholder": "Ex. 2 gardiens de nuit, 8 caméras",
            },
            {
                "key": "duree",
                "label": "Durée",
                "type": "select",
                "options": ["Ponctuel (un événement)", "Quelques mois", "Contrat à l'année"],
            },
        ],
    },
    "evenementiel": {
        "types_service": [
            "Sonorisation / éclairage",
            "Location bâches, chaises, tentes",
            "Traiteur",
            "Décoration",
            "Photo / vidéo",
        ],
        "champs": [
            {
                "key": "type_evenement",
                "label": "Quel événement ?",
                "type": "select",
                "required": True,
                "options": [
                    "Mariage",
                    "Baptême",
                    "Funérailles",
                    "Anniversaire",
                    "Séminaire / atelier",
                    "Lancement commercial",
                ],
            },
            {
                "key": "nombre_invites",
                "label": "Nombre d'invités",
                "type": "text",
                "required": True,
                "placeholder": "Ex. 150, 300, 500",
            },
            {
                "key": "lieu_evenement",
                "label": "Lieu de l'événement",
                "type": "text",
                "placeholder": "Ex. cour familiale, salle des fêtes, maison des jeunes",
            },
            {
                "key": "prestations",
                "label": "Ce qu'il faut prévoir",
                "type": "text",
                "placeholder": "Ex. bâches + 300 chaises, sono avec DJ, repas pour 200 personnes",
            },
        ],
    },
    "comptabilite & gestion": {
        "types_service": [
            "Tenue de comptabilité",
            "Déclarations fiscales et sociales",
            "Création d'entreprise",
            "Formation du personnel",
        ],
        "champs": [
            {
                "key": "forme_juridique",
                "label": "Forme de la structure",
                "type": "select",
                "required": True,
                "options": [
                    "Entreprise individuelle",
                    "SARL / SA",
                    "Association / ONG",
                    "Coopérative",
                    "Pas encore créée",
                ],
            },
            {
                "key": "effectif",
                "label": "Nombre d'employés",
                "type": "text",
                "placeholder": "Ex. 3, 12, 40",
            },
            {
                "key": "besoin_precis",
                "label": "Qu'attendez-vous exactement ?",
                "type": "text",
                "required": True,
                "placeholder": "Ex. tenue mensuelle des comptes et déclaration TVA, statuts et immatriculation",
            },
        ],
    },
    "services a domicile": {
        "types_service": [
            "Ménage / repassage",
            "Cuisine à domicile",
            "Garde d'enfants",
            "Chauffeur particulier",
        ],
        "champs": [
            {
                "key": "frequence",
                "label": "À quelle fréquence ?",
                "type": "select",
                "required": True,
                "options": ["Ponctuel", "Quelques jours par semaine", "Tous les jours"],
            },
            {
                "key": "horaires",
                "label": "Horaires souhaités",
                "type": "text",
                "placeholder": "Ex. lundi, mercredi et vendredi de 8 h à 14 h",
            },
            {
                "key": "foyer",
                "label": "Taille du foyer",
                "type": "text",
                "placeholder": "Ex. 2 adultes et 3 enfants",
            },
        ],
    },
}

# Anciennes clés encore présentes sur des besoins existants.
LEGACY_LABELS = {
    "distance_estimee_km": "Distance estimée (km)",
    "date_depart_souhaitee": "Date de départ souhaitée",
    "contexte_technique": "Contexte",
    "stack_souhaitee": "Solution souhaitée",
    "niveau_securite": "Niveau de sécurité",
    "support_requis": "Support après livraison",
    "surface_estimee_m2": "Surface estimée (m²)",
    "contraintes_site": "Contraintes du site",
    "permis_autorisation": "Permis / autorisation",
}


def default_besoin_config(category_name):
    """{"types_service": [...], "champs": [...]} pour un nom de catégorie connu, sinon None."""
    return BESOIN_CATEGORY_FIELDS.get(normalize_text(category_name))
