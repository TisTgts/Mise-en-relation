"""
Données de démonstration pour seed_db, calées sur le pays actif (pays/<code>.json).

Scénario : une plateforme qui démarre dans les deux villes principales du pays.
  - 1 super administrateur et 2 administrateurs ;
  - par ville : 2 prestataires et 2 clients (une entreprise et un particulier ou un hôtel) ;
  - des besoins à tous les stades (ouvert, devis en attente, en cours, terminé avec avis).

Les identifiants de connexion ne dépendent pas du pays (client@demo.local, etc.) ;
les personnes, entreprises, quartiers et téléphones, eux, changent.
Montants en FCFA.
"""
from decimal import Decimal

from transport_platform.country import get_country

DEMO_PASSWORD = "demo1234"

# Types de service = ceux de services/besoin_fields.py, pour que les catégories créées
# par le seed et celles créées par le super admin restent identiques.
CATEGORIES = {
    "BTP & Travaux": {
        "description": "Construction, rénovation, plomberie, électricité, forage et installations solaires.",
        "sous_categories": {
            "Maçonnerie / construction": "Villas, murs de clôture, dalles et gros œuvre.",
            "Plomberie": "Installation sanitaire, fuites, château d'eau et surpresseur.",
            "Électricité bâtiment": "Câblage, tableau électrique, branchement au réseau.",
            "Carrelage / peinture": "Finitions intérieures et extérieures.",
            "Forage / puits": "Forage, pompe immergée et réservoir.",
            "Installation solaire": "Kits solaires, onduleurs, batteries et pompage solaire.",
            "Fosse septique / assainissement": "Fosses, puisards et évacuation des eaux usées.",
        },
    },
    "Transport & Logistique": {
        "description": "Livraisons, transport de marchandises entre villes et déménagements.",
        "sous_categories": {
            "Livraison en ville": "Colis et courses livrés à moto ou en tricycle.",
            "Transport entre villes": "Marchandises et vivres d'une ville à l'autre.",
            "Déménagement": "Maisons, bureaux et boutiques, avec manutention.",
            "Transport de marchandises": "Approvisionnement des boutiques et dépôts.",
            "Enlèvement au port / à la douane": "Récupération des conteneurs et colis dédouanés.",
            "Location camion avec chauffeur": "Camion ou bâchée à la journée.",
        },
    },
    "Informatique & Digital": {
        "description": "Ordinateurs, réseaux, sites internet, logiciels de gestion et formation.",
        "sous_categories": {
            "Réparation ordinateur / imprimante": "Dépannage matériel et logiciel.",
            "Installation réseau / Wi-Fi": "Réseau de bureau, Wi-Fi et partage d'imprimante.",
            "Site internet": "Sites vitrines et boutiques en ligne avec paiement Mobile Money.",
            "Page Facebook / WhatsApp Business": "Présence en ligne des commerces.",
            "Logiciel de gestion (caisse, stock)": "Caisse, stock et facturation.",
            "Formation informatique": "Bureautique et outils de gestion pour le personnel.",
        },
    },
    "Maintenance & Réparation": {
        "description": "Climatisation, froid, électroménager, groupes électrogènes et équipements solaires.",
        "sous_categories": {
            "Climatisation / froid": "Pose, recharge de gaz et entretien des climatiseurs.",
            "Électroménager (frigo, congélateur, TV)": "Réparation à domicile ou en atelier.",
            "Groupe électrogène": "Entretien, vidange et dépannage des groupes.",
            "Panneaux solaires / batteries": "Contrôle, nettoyage et remplacement des batteries.",
            "Moto / véhicule": "Mécanique moto et auto.",
            "Téléphone / tablette": "Écrans, batteries et connecteurs.",
            "Contrat d'entretien": "Visites régulières des équipements.",
        },
    },
    "Nettoyage & Hygiène": {
        "description": "Nettoyage professionnel, désinsectisation et entretien des espaces.",
        "sous_categories": {
            "Nettoyage de bureaux / magasins": "Entretien quotidien ou hebdomadaire des locaux.",
            "Nettoyage après chantier": "Remise en état après travaux.",
            "Désinsectisation / dératisation": "Traitement contre moustiques, cafards et rongeurs.",
            "Vidange de fosse septique": "Camion vidangeur et évacuation.",
            "Entretien de cour et jardin": "Désherbage, taille et arrosage.",
        },
    },
    "Sécurité & Gardiennage": {
        "description": "Gardiennage, vidéosurveillance et protection des biens.",
        "sous_categories": {
            "Gardiennage": "Agents de jour ou de nuit pour maisons, magasins et chantiers.",
            "Vidéosurveillance": "Caméras, enregistreur et consultation sur téléphone.",
            "Alarme / clôture électrique": "Alarmes anti-intrusion et clôtures électriques.",
            "Sécurité d'événement": "Agents pour cérémonies et manifestations.",
        },
    },
    "Événementiel": {
        "description": "Mariages, baptêmes, funérailles, séminaires et lancements commerciaux.",
        "sous_categories": {
            "Sonorisation / éclairage": "Sono, micros, DJ et éclairage.",
            "Location bâches, chaises, tentes": "Matériel livré et monté sur place.",
            "Traiteur": "Repas et boissons pour les invités.",
            "Décoration": "Décoration de salle et de cour.",
            "Photo / vidéo": "Reportage photo et vidéo.",
        },
    },
    "Comptabilité & Gestion": {
        "description": "Comptabilité, fiscalité, création d'entreprise et formation du personnel.",
        "sous_categories": {
            "Tenue de comptabilité": "Saisie, bilan et états financiers.",
            "Déclarations fiscales et sociales": "TVA, impôts et cotisations sociales.",
            "Création d'entreprise": "Statuts, immatriculation et démarches.",
            "Formation du personnel": "Gestion, vente et accueil client.",
        },
    },
    "Services à domicile": {
        "description": "Aide ménagère, cuisine, garde d'enfants et chauffeur.",
        "sous_categories": {
            "Ménage / repassage": "Entretien de la maison et du linge.",
            "Cuisine à domicile": "Repas préparés à la maison.",
            "Garde d'enfants": "Nounou à temps plein ou partiel.",
            "Chauffeur particulier": "Chauffeur pour la famille ou un dirigeant.",
        },
    },
}

# Tout ce qui change d'un pays à l'autre. Les villes suivent pays/<code>.json.
FLAVORS = {
    "bf": {
        "ville1": "Ouagadougou",
        "ville2": "Bobo-Dioulasso",
        "court1": "Ouaga",
        "court2": "Bobo",
        "environs1": ["Ziniaré", "Koudougou"],
        "environs2": ["Banfora", "Orodara"],
        "pays_voisins": "Côte d'Ivoire et Mali",
        "electricite": "SONABEL",
        "eau": "ONEA",
        "mobile_money": ["Orange Money", "Moov Money"],
        "quartiers": {
            "f1": ("Patte d'Oie", 12.3330, -1.5160, "Avenue Babanguida, près de l'échangeur"),
            "f2": ("Koulouba", 12.3790, -1.5150, "Rue de la Chance, immeuble Kanazoé"),
            "c1": ("Gounghin", 12.3640, -1.5450, "Avenue de la Liberté, face au marché de Gounghin"),
            "c2": ("Pissy", 12.3480, -1.5800, "Rue 17.42, derrière le CSPS de Pissy"),
            "f3": ("Colsama", 11.1920, -4.2850, "Route de Banfora, parking poids lourds"),
            "f4": ("Belleville", 11.1830, -4.3050, "Rue Malherbe, atelier en face de la pharmacie"),
            "c3": ("Kodeni", 11.1510, -4.2740, "Zone artisanale de Kodeni, lot 8"),
            "c4": ("Sarfalao", 11.1650, -4.3120, "Avenue de la Révolution, Sarfalao"),
        },
        "staff": {
            "superadmin": ("Awa", "Ténin", "+226 70 10 20 30"),
            "admin": ("Mamadou", "Kaboré", "+226 76 12 34 56"),
            "admin2": ("Salimata", "Ouédraogo", "+226 66 98 76 54"),
        },
        "personnes": {
            "f1": ("Amadou", "Sawadogo", "+226 75 21 45 18"),
            "f2": ("Clarisse", "Paré", "+226 76 33 52 07"),
            "f3": ("Seydou", "Sanou", "+226 66 45 08 62"),
            "f4": ("Kadidia", "Traoré", "+226 65 17 29 84"),
            "c1": ("Ibrahim", "Zongo", "+226 77 40 11 95"),
            "c2": ("Aminata", "Savadogo", "+226 74 52 36 70"),
            "c3": ("Issa", "Millogo", "+226 64 68 24 13"),
            "c4": ("Mariam", "Koné", "+226 75 09 81 46"),
        },
        "entreprises": {
            "f1": "Faso Bâtir Construction SARL",
            "f2": "Kanazoé Digital",
            "f3": "Sya Transport & Logistique",
            "f4": "Houet Froid Services",
            "c1": "Pharmacie Wend-Kuni",
            "c3": "Karité Délices SARL",
            "c4": "Auberge Les Manguiers",
        },
        "agro_produit": "beurre de karité",
        "agro_secteur": "Agroalimentaire, transformation du karité",
        "agro_export": "le beurre et le savon de karité",
        "agrement_btp": "Agrément technique BTP (ministère des Infrastructures)",
    },
    "tg": {
        "ville1": "Lomé",
        "ville2": "Sokodé",
        "court1": "Lomé",
        "court2": "Sokodé",
        "environs1": ["Tsévié", "Aného"],
        "environs2": ["Kara", "Bafilo"],
        "pays_voisins": "Bénin et Ghana",
        "electricite": "CEET",
        "eau": "TdE",
        "mobile_money": ["TMoney", "Flooz"],
        "quartiers": {
            "f1": ("Agoè", 6.2220, 1.2050, "Agoè Assiyéyé, près du marché"),
            "f2": ("Tokoin", 6.1480, 1.2200, "Boulevard du 13 Janvier, Tokoin Hôpital"),
            "c1": ("Bé", 6.1380, 1.2380, "Rue du marché de Bé, en face de l'église"),
            "c2": ("Adidogomé", 6.1630, 1.1530, "Adidogomé Sagbado, après la station"),
            "f3": ("Komah", 8.9920, 1.1450, "Route de Kara, gare routière de Komah"),
            "f4": ("Centre", 8.9840, 1.1350, "Rue du grand marché, atelier bleu"),
            "c3": ("Kpangalam", 8.9700, 1.1280, "Kpangalam, magasin de la coopérative"),
            "c4": ("Kparatao", 9.0050, 1.1250, "Route de Kparatao, à 300 m du carrefour"),
        },
        "staff": {
            "superadmin": ("Afi", "Mensah", "+228 90 10 20 30"),
            "admin": ("Kossi", "Agbéko", "+228 91 12 34 56"),
            "admin2": ("Ayaba", "Lawson", "+228 98 76 54 32"),
        },
        "personnes": {
            "f1": ("Komla", "Adjovi", "+228 90 21 45 18"),
            "f2": ("Akouvi", "Amegah", "+228 92 33 52 07"),
            "f3": ("Issifou", "Tchakondo", "+228 99 45 08 62"),
            "f4": ("Rachida", "Ouro-Agoro", "+228 97 17 29 84"),
            "c1": ("Koffi", "Agbodjan", "+228 93 40 11 95"),
            "c2": ("Edem", "Kpodar", "+228 96 52 36 70"),
            "c3": ("Moubarak", "Tchédré", "+228 70 68 24 13"),
            "c4": ("Nafissatou", "Bawa", "+228 79 09 81 46"),
        },
        "entreprises": {
            "f1": "Togo Bâtir SARL",
            "f2": "Lomé Digital Lab",
            "f3": "Tchaoudjo Transport",
            "f4": "Sokodé Froid Services",
            "c1": "Pharmacie de la Paix",
            "c3": "Coopérative Soja Tchaoudjo",
            "c4": "Hôtel Le Relais de Sokodé",
        },
        "agro_produit": "soja en sacs",
        "agro_secteur": "Agroalimentaire, collecte et vente de soja",
        "agro_export": "le soja et le tourteau",
        "agrement_btp": "Agrément du ministère des Travaux publics",
    },
}

# Formules Premium : prix de lancement (FCFA / 12 mois).
PRIX_PREMIUM = {"client": 15000, "fournisseur": 30000}


def _place(F, key):
    quartier, lat, lng, adresse = F["quartiers"][key]
    ville = F["ville1"] if key in ("f1", "f2", "c1", "c2") else F["ville2"]
    return {
        "ville": ville,
        "quartier": quartier,
        "adresse": f"{adresse}, {ville}",
        "latitude": lat,
        "longitude": lng,
    }


def _person(F, key, username, email):
    first_name, last_name, telephone = F["personnes"][key]
    return {
        "key": key,
        "username": username,
        "email": email,
        "first_name": first_name,
        "last_name": last_name,
        "telephone": telephone,
        "emplacement": _place(F, key),
    }


def _staff(F):
    rows = [
        ("superadmin", "superadmin@demo.local", "super_admin"),
        ("admin", "admin@demo.local", "administrateur"),
        ("admin2", "admin2@demo.local", "administrateur"),
    ]
    staff = []
    for username, email, utype in rows:
        first_name, last_name, telephone = F["staff"][username]
        staff.append({
            "username": username,
            "email": email,
            "type_utilisateur": utype,
            "first_name": first_name,
            "last_name": last_name,
            "telephone": telephone,
        })
    return staff


def _fournisseurs(F):
    v1, v2, c1, c2 = F["ville1"], F["ville2"], F["court1"], F["court2"]
    E = F["entreprises"]
    mm = " / ".join(F["mobile_money"])

    f1 = _person(F, "f1", "fournisseur_demo", "fournisseur@demo.local")
    f1.update({
        "raison_sociale": E["f1"],
        "annees_experience": 12,
        "certifications": [F["agrement_btp"], "Assurance responsabilité civile professionnelle"],
        "zones": [v1, *F["environs1"]],
        "tarif_horaire": Decimal("10000"),
        "disponibilites": {"lundi-samedi": "7 h - 18 h"},
        "abonnement_type": "premium",
        "prestations": [
            {
                "intitule": "Construction de villa clé en main",
                "categorie": "BTP & Travaux",
                "sous_categorie": "Maçonnerie / construction",
                "description": (
                    "Étude du plan, fondations, élévation, toiture et finitions. Équipe de 12 ouvriers, "
                    "suivi de chantier avec photos chaque semaine et paiement par tranches."
                ),
                "mode_tarification": "devis",
                "tarif_min": Decimal("8000000"),
                "tarif_max": Decimal("35000000"),
                "caracteristiques": {
                    "experience": "Plus de 5 ans",
                    "taille_equipe": "6 à 15 ouvriers",
                    "materiaux": "Oui",
                    "realisations": f"Villas à {v1} et environs, école de 3 classes à {F['environs1'][0]}",
                    "garantie": "6 mois ou plus",
                },
            },
            {
                "intitule": "Plomberie : installation et dépannage",
                "categorie": "BTP & Travaux",
                "sous_categorie": "Plomberie",
                "description": (
                    f"Fuites, robinetterie, chauffe-eau, surpresseur et raccordement {F['eau']}. "
                    "Intervention le jour même dans la ville."
                ),
                "mode_tarification": "forfait",
                "tarif_min": Decimal("15000"),
                "tarif_max": Decimal("250000"),
                "caracteristiques": {
                    "experience": "Plus de 5 ans",
                    "taille_equipe": "2 à 5 ouvriers",
                    "materiaux": "Selon le chantier",
                    "garantie": "3 mois",
                },
            },
            {
                "intitule": "Installation solaire maison et commerce",
                "categorie": "BTP & Travaux",
                "sous_categorie": "Installation solaire",
                "description": (
                    f"Kits solaires avec onduleur et batteries lithium pour ne plus subir les coupures {F['electricite']}. "
                    "Dimensionnement gratuit selon vos appareils."
                ),
                "mode_tarification": "devis",
                "tarif_min": Decimal("450000"),
                "tarif_max": Decimal("4500000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "taille_equipe": "2 à 5 ouvriers",
                    "materiaux": "Oui",
                    "realisations": f"Boutiques et pharmacies à {v1}, pompage solaire à {F['environs1'][0]}",
                    "garantie": "6 mois ou plus",
                },
            },
            {
                "intitule": "Carrelage et peinture intérieure",
                "categorie": "BTP & Travaux",
                "sous_categorie": "Carrelage / peinture",
                "description": "Pose de carreaux et peinture. Prix au m², fournitures non comprises.",
                "mode_tarification": "fixe",
                "tarif_min": Decimal("3500"),
                "tarif_max": Decimal("6000"),
                "caracteristiques": {
                    "experience": "Plus de 5 ans",
                    "taille_equipe": "2 à 5 ouvriers",
                    "materiaux": "Non, le client les achète",
                    "garantie": "1 mois",
                },
            },
        ],
    })

    f2 = _person(F, "f2", "fournisseur2_demo", "fournisseur2@demo.local")
    f2.update({
        "raison_sociale": E["f2"],
        "annees_experience": 5,
        "certifications": ["Partenaire revendeur Hikvision", "Formation Cisco CCNA"],
        "zones": [v1, v2],
        "tarif_horaire": Decimal("7500"),
        "disponibilites": {"lundi-vendredi": "8 h - 18 h", "samedi": "9 h - 13 h"},
        "abonnement_type": "premium",
        "prestations": [
            {
                "intitule": "Site internet pour commerce et PME",
                "categorie": "Informatique & Digital",
                "sous_categorie": "Site internet",
                "description": (
                    f"Site vitrine ou boutique en ligne avec paiement {mm}, nom de domaine et hébergement "
                    "la première année. Livraison en 3 à 6 semaines."
                ),
                "mode_tarification": "forfait",
                "tarif_min": Decimal("350000"),
                "tarif_max": Decimal("1500000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "realisations": f"Site d'une pharmacie à {c1}, boutique en ligne de pagnes, site d'une ONG",
                    "mode_intervention": "Sur place ou à distance",
                    "suivi": "Contrat de maintenance possible",
                },
            },
            {
                "intitule": "Installation réseau et Wi-Fi de bureau",
                "categorie": "Informatique & Digital",
                "sous_categorie": "Installation réseau / Wi-Fi",
                "description": "Câblage, Wi-Fi sécurisé, partage d'imprimante et sauvegarde des données.",
                "mode_tarification": "forfait",
                "tarif_min": Decimal("150000"),
                "tarif_max": Decimal("800000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "mode_intervention": "Sur place",
                    "suivi": "Suivi pendant 1 mois",
                },
            },
            {
                "intitule": "Logiciel de caisse et de gestion de stock",
                "categorie": "Informatique & Digital",
                "sous_categorie": "Logiciel de gestion (caisse, stock)",
                "description": (
                    "Caisse avec ticket, alertes de rupture et de péremption, inventaire et rapport des ventes "
                    "du jour. Formation du personnel incluse."
                ),
                "mode_tarification": "devis",
                "tarif_min": Decimal("250000"),
                "tarif_max": Decimal("1200000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "mode_intervention": "Sur place ou à distance",
                    "suivi": "Formation à l'utilisation",
                },
            },
            {
                "intitule": "Caméras de surveillance consultables sur téléphone",
                "categorie": "Sécurité & Gardiennage",
                "sous_categorie": "Vidéosurveillance",
                "description": "Caméras jour et nuit, enregistreur 30 jours et application mobile.",
                "mode_tarification": "devis",
                "tarif_min": Decimal("300000"),
                "tarif_max": Decimal("2000000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "deplacement": "Je me déplace chez le client",
                },
            },
        ],
    })

    f3 = _person(F, "f3", "fournisseur3_demo", "fournisseur3@demo.local")
    f3.update({
        "raison_sociale": E["f3"],
        "annees_experience": 9,
        "certifications": ["Licence de transport public de marchandises", "Assurance marchandises transportées"],
        "zones": [v2, v1, *F["environs2"]],
        "tarif_horaire": Decimal("6000"),
        "disponibilites": {"tous les jours": "6 h - 20 h"},
        "abonnement_type": "premium",
        "prestations": [
            {
                "intitule": "Livraison en ville à moto et en tricycle",
                "categorie": "Transport & Logistique",
                "sous_categorie": "Livraison en ville",
                "description": f"Colis, courses du marché et livraisons de boutique partout dans {c2}.",
                "mode_tarification": "fixe",
                "tarif_min": Decimal("1000"),
                "tarif_max": Decimal("5000"),
                "caracteristiques": {
                    "vehicules": "4 motos, 2 tricycles",
                    "capacite_max": "500 kg",
                    "trajets": "En ville seulement",
                    "manutention": "Inclus (j'ai des manœuvres)",
                },
            },
            {
                "intitule": f"Transport de marchandises {c2} - {c1}",
                "categorie": "Transport & Logistique",
                "sous_categorie": "Transport entre villes",
                "description": (
                    f"Départs plusieurs fois par semaine entre {v2} et {v1}, bâche et sangles fournies, "
                    "suivi du camion par téléphone."
                ),
                "mode_tarification": "devis",
                "tarif_min": Decimal("150000"),
                "tarif_max": Decimal("650000"),
                "caracteristiques": {
                    "vehicules": "2 camions 10 tonnes, 1 bâchée",
                    "capacite_max": "10 tonnes",
                    "trajets": "Aussi vers les pays voisins",
                    "manutention": "Possible en supplément",
                },
            },
            {
                "intitule": "Déménagement maison et bureau",
                "categorie": "Transport & Logistique",
                "sous_categorie": "Déménagement",
                "description": "Emballage, démontage des meubles, transport et remontage.",
                "mode_tarification": "forfait",
                "tarif_min": Decimal("60000"),
                "tarif_max": Decimal("350000"),
                "caracteristiques": {
                    "vehicules": "1 camion 10 tonnes, 1 bâchée",
                    "trajets": "En ville et entre villes du pays",
                    "manutention": "Inclus (j'ai des manœuvres)",
                },
            },
            {
                "intitule": "Location camion avec chauffeur",
                "categorie": "Transport & Logistique",
                "sous_categorie": "Location camion avec chauffeur",
                "description": "Camion 10 tonnes avec chauffeur, à la journée. Carburant en sus.",
                "mode_tarification": "fixe",
                "tarif_min": Decimal("75000"),
                "tarif_max": Decimal("120000"),
                "caracteristiques": {
                    "vehicules": "2 camions 10 tonnes",
                    "capacite_max": "10 tonnes",
                    "trajets": "Aussi vers les pays voisins",
                },
            },
        ],
    })

    f4 = _person(F, "f4", "fournisseur4_demo", "fournisseur4@demo.local")
    f4.update({
        "raison_sociale": E["f4"],
        "annees_experience": 7,
        "certifications": ["Attestation de manipulation des fluides frigorigènes"],
        "zones": [v2, *F["environs2"]],
        "tarif_horaire": Decimal("5000"),
        "disponibilites": {"lundi-samedi": "7 h 30 - 18 h 30"},
        "abonnement_type": "standard",
        "prestations": [
            {
                "intitule": "Entretien et réparation de climatiseurs",
                "categorie": "Maintenance & Réparation",
                "sous_categorie": "Climatisation / froid",
                "description": "Nettoyage des splits, recharge de gaz, remplacement de condensateur et contrat d'entretien.",
                "mode_tarification": "forfait",
                "tarif_min": Decimal("10000"),
                "tarif_max": Decimal("60000"),
                "caracteristiques": {
                    "experience": "Plus de 5 ans",
                    "marques": "LG, Samsung, Midea, Nasco",
                    "deplacement": "Les deux",
                    "pieces": "Selon la panne",
                    "delai": "Sous 24 à 48 h",
                    "garantie": "3 mois",
                },
            },
            {
                "intitule": "Réparation frigo et congélateur",
                "categorie": "Maintenance & Réparation",
                "sous_categorie": "Électroménager (frigo, congélateur, TV)",
                "description": "Diagnostic sur place, compresseur, thermostat et fuite de gaz.",
                "mode_tarification": "forfait",
                "tarif_min": Decimal("10000"),
                "tarif_max": Decimal("75000"),
                "caracteristiques": {
                    "experience": "Plus de 5 ans",
                    "marques": "Haier, Samsung, LG, Nasco",
                    "deplacement": "Les deux",
                    "pieces": "Je les fournis",
                    "delai": "Le jour même",
                    "garantie": "3 mois",
                },
            },
            {
                "intitule": "Maintenance de groupe électrogène",
                "categorie": "Maintenance & Réparation",
                "sous_categorie": "Groupe électrogène",
                "description": "Vidange, filtres, batterie de démarrage et dépannage de 5 à 100 kVA.",
                "mode_tarification": "forfait",
                "tarif_min": Decimal("25000"),
                "tarif_max": Decimal("200000"),
                "caracteristiques": {
                    "experience": "3 à 5 ans",
                    "marques": "Perkins, SDMO, Kipor",
                    "deplacement": "Je me déplace chez le client",
                    "pieces": "Selon la panne",
                    "delai": "Le jour même",
                    "garantie": "1 mois",
                },
            },
            {
                "intitule": "Nettoyage de bureaux et magasins",
                "categorie": "Nettoyage & Hygiène",
                "sous_categorie": "Nettoyage de bureaux / magasins",
                "description": "Équipe de 4 agents, produits fournis. Prix mensuel selon la surface.",
                "mode_tarification": "fixe",
                "tarif_min": Decimal("50000"),
                "tarif_max": Decimal("300000"),
                "caracteristiques": {
                    "experience": "1 à 3 ans",
                    "deplacement": "Je me déplace chez le client",
                },
            },
        ],
    })
    return [f1, f2, f3, f4]


def _clients(F):
    v1, v2, c1, c2 = F["ville1"], F["ville2"], F["court1"], F["court2"]
    E = F["entreprises"]
    mm1, mm2 = F["mobile_money"]

    c1_ = _person(F, "c1", "client_demo", "client@demo.local")
    q = c1_["emplacement"]["quartier"]
    c1_.update({
        "raison_sociale": E["c1"],
        "secteur_activite": "Santé, pharmacie d'officine",
        "taille_entreprise": "TPE (9 employés)",
        "frequence_besoins": "mensuelle",
        "mode_paiement_preferes": [mm1, "Virement"],
        "plage_budget": {"min": 50000, "max": 2000000},
        "abonnement_type": "premium",
        "besoins": [
            {
                "intitule": "Logiciel de caisse et de stock pour la pharmacie",
                "sous_categorie": "Logiciel de gestion (caisse, stock)",
                "description": (
                    "Nous gérons encore le stock sur cahier. Il nous faut une caisse avec ticket, le suivi "
                    "des dates de péremption et un inventaire mensuel. 2 postes au comptoir."
                ),
                "lieu": f"{v1} - {q}, {E['c1']}",
                "budget": None,
                "mode_budget": "sur_devis",
                "urgence": "normale",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 6,
                "exigences": {
                    "structure": "Clinique / pharmacie",
                    "objectif": "Caisse, stock et alertes de péremption",
                    "materiel_existant": "2 ordinateurs, 1 imprimante ticket",
                    "paiement_mobile": "Oui",
                    "accompagnement": "Formation à l'utilisation",
                },
                "transaction": {
                    "fournisseur": "f2",
                    "prestation": "Logiciel de caisse et de gestion de stock",
                    "etape": "devis_en_attente",
                    "devis": Decimal("650000"),
                    "devis_description": (
                        "Logiciel de caisse 2 postes, import de votre liste de produits, alertes de péremption, "
                        "formation de 2 demi-journées et 3 mois d'assistance."
                    ),
                    "messages": [
                        ("fournisseur", f"Bonjour Dr {F['personnes']['c1'][1]}, combien de références avez-vous en stock environ ?"),
                        ("client", "Environ 1 800 produits. Nous voulons aussi suivre les ventes à crédit des assurés."),
                        ("fournisseur", "C'est noté, le module crédit est inclus. Je vous ai envoyé le devis."),
                    ],
                },
            },
            {
                "intitule": "Caméras de surveillance dans l'officine",
                "sous_categorie": "Vidéosurveillance",
                "description": "4 caméras (comptoir, réserve, entrée, parking) visibles sur mon téléphone.",
                "lieu": f"{v1} - {q}, {E['c1']}",
                "budget": Decimal("650000"),
                "mode_budget": "budget_fixe",
                "urgence": "haute",
                "flexible": False,
                "statut": "en_cours",
                "il_y_a_jours": 12,
                "exigences": {
                    "site": "Pharmacie (comptoir, réserve et parking)",
                    "horaires": "24 h/24",
                    "effectif": "4 caméras",
                    "duree": "Contrat à l'année",
                },
                "transaction": {
                    "fournisseur": "f2",
                    "prestation": "Caméras de surveillance consultables sur téléphone",
                    "etape": "en_cours",
                    "prix": Decimal("620000"),
                    "messages": [
                        ("client", "Pouvez-vous passer jeudi après la fermeture, vers 21 h ?"),
                        ("fournisseur", "Oui, nous serons là à 21 h avec 2 techniciens."),
                        ("fournisseur", "Les câbles sont posés, nous terminons le réglage de l'application demain."),
                    ],
                },
            },
            {
                "intitule": "Kit solaire pour le réfrigérateur à vaccins",
                "sous_categorie": "Installation solaire",
                "description": (
                    f"Les coupures {F['electricite']} cassent la chaîne du froid. Il faut alimenter le réfrigérateur "
                    "à vaccins et l'éclairage de la pharmacie pendant 8 heures."
                ),
                "lieu": f"{v1} - {q}, {E['c1']}",
                "budget": Decimal("1200000"),
                "mode_budget": "budget_fixe",
                "urgence": "haute",
                "flexible": False,
                "statut": "pourvue",
                "il_y_a_jours": 45,
                "exigences": {
                    "stade_chantier": "Bâtiment déjà habité",
                    "materiaux_fournis_par": "Le prestataire",
                    "dimension": "Réfrigérateur 200 L + 10 ampoules LED",
                    "acces_eau_electricite": "Oui, les deux",
                },
                "transaction": {
                    "fournisseur": "f1",
                    "prestation": "Installation solaire maison et commerce",
                    "etape": "terminee",
                    "prix": Decimal("1150000"),
                    "avis": (5, "Installation propre et rapide. Depuis, plus aucune rupture de la chaîne du froid."),
                    "messages": [
                        ("fournisseur", "4 panneaux de 450 W et 2 batteries lithium suffiront pour 8 heures."),
                        ("client", "D'accord, vous pouvez commencer samedi."),
                        ("fournisseur", "Installation terminée. Je repasse dans un mois pour le contrôle."),
                    ],
                },
            },
        ],
    })

    c2_ = _person(F, "c2", "client2_demo", "client2@demo.local")
    q = c2_["emplacement"]["quartier"]
    c2_.update({
        "raison_sociale": "",
        "secteur_activite": "Particulier",
        "taille_entreprise": "",
        "frequence_besoins": "ponctuelle",
        "mode_paiement_preferes": [mm2, mm1],
        "plage_budget": {"min": 20000, "max": 20000000},
        "abonnement_type": "standard",
        "besoins": [
            {
                "intitule": f"Construction d'une villa 3 chambres à {q}",
                "sous_categorie": "Maçonnerie / construction",
                "description": (
                    f"Terrain de 400 m² à {q}, plan déjà validé : villa 3 chambres, salon, 2 douches, "
                    "cuisine et mur de clôture. Je souhaite payer par tranches."
                ),
                "lieu": f"{v1} - {q}",
                "budget": None,
                "mode_budget": "sur_devis",
                "urgence": "normale",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 4,
                "exigences": {
                    "stade_chantier": "Terrain nu",
                    "materiaux_fournis_par": "Le prestataire",
                    "dimension": "Villa 3 chambres + mur de clôture de 80 m",
                    "acces_eau_electricite": "Électricité seulement",
                    "papiers_terrain": "En règle",
                },
                "transaction": {
                    "fournisseur": "f1",
                    "prestation": "Construction de villa clé en main",
                    "etape": "devis_en_attente",
                    "devis": Decimal("18500000"),
                    "devis_description": (
                        "Gros œuvre, toiture en bac alu, électricité, plomberie et carrelage. "
                        "Paiement en 4 tranches, durée 7 mois."
                    ),
                    "messages": [
                        ("fournisseur", "Bonjour, pouvez-vous m'envoyer une photo du plan ?"),
                        ("client", "Je vous l'envoie ce soir. Le forage est-il compris ?"),
                        ("fournisseur", "Non, le forage fait l'objet d'un devis séparé. Le devis de la villa est en ligne."),
                    ],
                },
            },
            {
                "intitule": "Fuite d'eau sous l'évier de la cuisine",
                "sous_categorie": "Plomberie",
                "description": "Le tuyau sous l'évier fuit depuis hier, il y a de l'eau partout dans la cuisine.",
                "lieu": f"{v1} - {q}",
                "budget": Decimal("25000"),
                "mode_budget": "budget_fixe",
                "urgence": "urgente",
                "flexible": False,
                "statut": "pourvue",
                "il_y_a_jours": 20,
                "exigences": {
                    "stade_chantier": "Bâtiment déjà habité",
                    "materiaux_fournis_par": "Le prestataire",
                },
                "transaction": {
                    "fournisseur": "f1",
                    "prestation": "Plomberie : installation et dépannage",
                    "etape": "terminee",
                    "prix": Decimal("22000"),
                    "avis": (4, "Plombier arrivé en 2 heures, travail correct. Un peu cher pour la pièce."),
                    "messages": [
                        ("client", "Pouvez-vous venir aujourd'hui ? C'est urgent."),
                        ("fournisseur", "Mon plombier arrive vers 15 h."),
                    ],
                },
            },
            {
                "intitule": "Mariage de ma fille : bâches, 300 chaises et sonorisation",
                "sous_categorie": "Location bâches, chaises, tentes",
                "description": "Cérémonie dans la cour familiale, il faut 3 bâches, 300 chaises, 30 tables et une sono.",
                "lieu": f"{v1} - {q}",
                "budget": Decimal("450000"),
                "mode_budget": "budget_fixe",
                "urgence": "normale",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 2,
                "exigences": {
                    "type_evenement": "Mariage",
                    "nombre_invites": "300",
                    "lieu_evenement": "Cour familiale",
                    "prestations": "3 bâches, 300 chaises, 30 tables, sono avec DJ",
                },
            },
            {
                "intitule": "Aide ménagère 3 jours par semaine",
                "sous_categorie": "Ménage / repassage",
                "description": "Ménage, lessive et repassage pour une famille de 5 personnes.",
                "lieu": f"{v1} - {q}",
                "budget": Decimal("45000"),
                "mode_budget": "budget_fixe",
                "urgence": "basse",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 1,
                "exigences": {
                    "frequence": "Quelques jours par semaine",
                    "horaires": "Lundi, mercredi et vendredi de 8 h à 15 h",
                    "foyer": "2 adultes et 3 enfants",
                },
            },
        ],
    })

    c3_ = _person(F, "c3", "client3_demo", "client3@demo.local")
    q = c3_["emplacement"]["quartier"]
    c3_.update({
        "raison_sociale": E["c3"],
        "secteur_activite": F["agro_secteur"],
        "taille_entreprise": "PME (25 employés)",
        "frequence_besoins": "mensuelle",
        "mode_paiement_preferes": ["Virement", mm1],
        "plage_budget": {"min": 75000, "max": 3000000},
        "abonnement_type": "premium",
        "besoins": [
            {
                "intitule": f"Transport de 20 tonnes de {F['agro_produit']} vers {v1}",
                "sous_categorie": "Transport entre villes",
                "description": (
                    f"Livraison chez notre grossiste à {v1}. Chargement à notre magasin de {q}, "
                    "départ en début de semaine."
                ),
                "lieu": f"{v2} - {q} vers {v1}",
                "budget": Decimal("420000"),
                "mode_budget": "budget_fixe",
                "urgence": "haute",
                "flexible": False,
                "statut": "en_cours",
                "il_y_a_jours": 5,
                "exigences": {
                    "type_marchandise": F["agro_produit"],
                    "volume_estime": "20 tonnes",
                    "trajet": f"{v2} ({q}) → {v1}",
                    "vehicule_adapte": "Gros porteur",
                    "manutention": "Oui, chargement et déchargement",
                },
                "transaction": {
                    "fournisseur": "f3",
                    "prestation": f"Transport de marchandises {c2} - {c1}",
                    "etape": "en_cours",
                    "prix": Decimal("400000"),
                    "messages": [
                        ("fournisseur", "Le camion sera chez vous lundi à 6 h pour le chargement."),
                        ("client", "Parfait. Prévoyez la bâche, il risque de pleuvoir."),
                        ("fournisseur", f"Chargement terminé, départ pour {v1}. Arrivée prévue ce soir."),
                    ],
                },
            },
            {
                "intitule": "Réparation du groupe électrogène de l'atelier",
                "sous_categorie": "Groupe électrogène",
                "description": "Le groupe de 30 kVA ne démarre plus. La production est arrêtée pendant les coupures.",
                "lieu": f"{v2} - {q}, {E['c3']}",
                "budget": Decimal("150000"),
                "mode_budget": "budget_fixe",
                "urgence": "urgente",
                "flexible": False,
                "statut": "pourvue",
                "il_y_a_jours": 30,
                "exigences": {
                    "equipement_concerne": "Groupe électrogène 30 kVA",
                    "panne_constatee": "Ne démarre plus, la batterie est neuve",
                    "marque_modele": "Perkins",
                    "lieu_reparation": "Chez moi / sur place",
                    "frequence_intervention": "Une seule fois",
                },
                "transaction": {
                    "fournisseur": "f4",
                    "prestation": "Maintenance de groupe électrogène",
                    "etape": "terminee",
                    "prix": Decimal("135000"),
                    "avis": (5, "Panne trouvée en une heure (pompe à gasoil). Le groupe tourne bien depuis."),
                    "messages": [
                        ("fournisseur", "J'arrive dans 1 heure avec mon mécanicien."),
                        ("fournisseur", "La pompe d'injection était bouchée, elle est remplacée."),
                    ],
                },
            },
            {
                "intitule": "Site internet pour vendre à l'export",
                "sous_categorie": "Site internet",
                "description": (
                    f"Nous voulons présenter {F['agro_export']} aux acheteurs étrangers : catalogue, certificats "
                    "et formulaire de commande, en français et en anglais."
                ),
                "lieu": f"{v2} - {q}",
                "budget": None,
                "mode_budget": "sur_devis",
                "urgence": "basse",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 8,
                "exigences": {
                    "structure": "Entreprise / PME",
                    "objectif": "Site bilingue avec catalogue et demande de devis",
                    "paiement_mobile": "Non",
                    "accompagnement": "Contrat de maintenance",
                },
                "transaction": {
                    "fournisseur": "f2",
                    "prestation": "Site internet pour commerce et PME",
                    "etape": "devis_en_attente",
                    "devis": Decimal("900000"),
                    "devis_description": "Site bilingue de 8 pages, catalogue, formulaire de commande, hébergement 1 an.",
                    "messages": [
                        ("fournisseur", "Avez-vous déjà des photos de vos produits et de l'usine ?"),
                        ("client", "Oui, nous en avons une cinquantaine."),
                    ],
                },
            },
            {
                "intitule": "Tenue de la comptabilité et déclarations mensuelles",
                "sous_categorie": "Tenue de comptabilité",
                "description": "Saisie mensuelle, déclaration TVA et préparation du bilan annuel.",
                "lieu": f"{v2} - {q}",
                "budget": Decimal("75000"),
                "mode_budget": "budget_fixe",
                "urgence": "normale",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 3,
                "exigences": {
                    "forme_juridique": "SARL / SA",
                    "effectif": "25",
                    "besoin_precis": "Tenue mensuelle des comptes, TVA et bilan",
                },
            },
        ],
    })

    c4_ = _person(F, "c4", "client4_demo", "client4@demo.local")
    q = c4_["emplacement"]["quartier"]
    c4_.update({
        "raison_sociale": E["c4"],
        "secteur_activite": "Hôtellerie, restauration",
        "taille_entreprise": "TPE (14 employés)",
        "frequence_besoins": "trimestrielle",
        "mode_paiement_preferes": [mm1, mm2, "Espèces"],
        "plage_budget": {"min": 30000, "max": 1000000},
        "abonnement_type": "standard",
        "besoins": [
            {
                "intitule": "Entretien des 18 climatiseurs de l'hôtel",
                "sous_categorie": "Climatisation / froid",
                "description": "Nettoyage et recharge avant la saison chaude, 18 splits de 1,5 CV dans les chambres.",
                "lieu": f"{v2} - {q}, {E['c4']}",
                "budget": Decimal("270000"),
                "mode_budget": "budget_fixe",
                "urgence": "haute",
                "flexible": False,
                "statut": "en_cours",
                "il_y_a_jours": 9,
                "exigences": {
                    "equipement_concerne": "18 climatiseurs split 1,5 CV",
                    "panne_constatee": "Refroidissent mal, entretien annuel",
                    "marque_modele": "LG et Midea",
                    "lieu_reparation": "Chez moi / sur place",
                    "frequence_intervention": "Entretien 2 fois par an",
                },
                "transaction": {
                    "fournisseur": "f4",
                    "prestation": "Entretien et réparation de climatiseurs",
                    "etape": "en_cours",
                    "prix": Decimal("252000"),
                    "messages": [
                        ("client", "Merci de travailler chambre par chambre pour ne pas gêner les clients."),
                        ("fournisseur", "Bien sûr. 10 chambres faites aujourd'hui, nous finissons demain."),
                    ],
                },
            },
            {
                "intitule": "Livraison des achats du marché chaque matin",
                "sous_categorie": "Livraison en ville",
                "description": "Légumes, viande et boissons du grand marché à l'hôtel avant 9 h, 6 jours sur 7.",
                "lieu": f"{v2} - grand marché vers {q}",
                "budget": Decimal("60000"),
                "mode_budget": "budget_fixe",
                "urgence": "normale",
                "flexible": True,
                "statut": "pourvue",
                "il_y_a_jours": 40,
                "exigences": {
                    "type_marchandise": "Vivres frais et casiers de boissons",
                    "volume_estime": "Environ 150 kg par jour",
                    "trajet": f"Grand marché de {v2} → hôtel ({q})",
                    "vehicule_adapte": "Tricycle",
                    "manutention": "Oui, chargement et déchargement",
                },
                "transaction": {
                    "fournisseur": "f3",
                    "prestation": "Livraison en ville à moto et en tricycle",
                    "etape": "terminee",
                    "prix": Decimal("60000"),
                    "avis": (4, "Livreur ponctuel et poli. Deux retards en un mois, sinon rien à redire."),
                    "messages": [
                        ("fournisseur", "Le tricycle passera au marché à 7 h chaque matin."),
                        ("client", "Très bien, ma cuisinière vous attendra à l'entrée."),
                    ],
                },
            },
            {
                "intitule": "Nettoyage des chambres après rénovation",
                "sous_categorie": "Nettoyage après chantier",
                "description": "6 chambres repeintes à remettre en état : poussière, traces de peinture, vitres.",
                "lieu": f"{v2} - {q}, {E['c4']}",
                "budget": Decimal("120000"),
                "mode_budget": "budget_fixe",
                "urgence": "normale",
                "flexible": True,
                "statut": "ouverte",
                "il_y_a_jours": 2,
                "exigences": {
                    "type_local": "Hôtel / restaurant",
                    "surface": "6 chambres de 20 m²",
                    "frequence": "Une seule fois",
                    "produits": "Fournis par le prestataire",
                },
            },
            {
                "intitule": "Gardien de nuit pour l'hôtel",
                "sous_categorie": "Gardiennage",
                "description": "Un agent de 19 h à 7 h, 7 jours sur 7, pour le portail et le parking.",
                "lieu": f"{v2} - {q}, {E['c4']}",
                "budget": Decimal("90000"),
                "mode_budget": "budget_fixe",
                "urgence": "normale",
                "flexible": False,
                "statut": "ouverte",
                "il_y_a_jours": 7,
                "exigences": {
                    "site": "Hôtel de 18 chambres avec parking",
                    "horaires": "La nuit",
                    "effectif": "1 gardien",
                    "duree": "Contrat à l'année",
                },
            },
        ],
    })
    return [c1_, c2_, c3_, c4_]


def get_seed_dataset(code=None):
    """Jeu de données complet pour le pays donné (par défaut le pays actif)."""
    country = get_country()
    code = (code or country.get("code") or "").lower()
    F = FLAVORS.get(code)
    if F is None:
        raise KeyError(code)
    return {
        "code": code,
        "pays": country.get("name", code),
        "villes": [F["ville1"], F["ville2"]],
        "mobile_money": F["mobile_money"],
        "password": DEMO_PASSWORD,
        "staff": _staff(F),
        "fournisseurs": _fournisseurs(F),
        "clients": _clients(F),
    }
