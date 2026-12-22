# Identifiants Utilisateurs (Test)

> Document de test. Ne pas utiliser en production.

## Mot de passe

- Tous les comptes créés par `python manage.py seed_db` utilisent le même mot de passe : `demo1234`.

## Principe

Le seed se cale sur le pays actif (`pays/active.json` ou `COUNTRY_CODE`) et sur ses deux villes
principales. Les e-mails de connexion sont les mêmes pour tous les pays ; les personnes, entreprises,
quartiers, téléphones et moyens de paiement changent.

| Pays | Ville 1 | Ville 2 | Mobile Money |
|------|---------|---------|--------------|
| Burkina Faso (`bf`) | Ouagadougou | Bobo-Dioulasso | Orange Money, Moov Money |
| Togo (`tg`) | Lomé | Sokodé | TMoney, Flooz |

## Administration

| Email | Rôle | Burkina Faso | Togo |
|-------|------|--------------|------|
| superadmin@demo.local | Super administrateur | Awa Ténin | Afi Mensah |
| admin@demo.local | Administrateur | Mamadou Kaboré | Kossi Agbéko |
| admin2@demo.local | Administrateur | Salimata Ouédraogo | Ayaba Lawson |

## Prestataires (2 par ville)

| Email | Ville | Activité | Burkina Faso | Togo |
|-------|-------|----------|--------------|------|
| fournisseur@demo.local | Ville 1 | BTP, plomberie, solaire (Premium) | Amadou Sawadogo, Faso Bâtir Construction SARL | Komla Adjovi, Togo Bâtir SARL |
| fournisseur2@demo.local | Ville 1 | Sites, réseaux, logiciels, caméras (Premium) | Clarisse Paré, Kanazoé Digital | Akouvi Amegah, Lomé Digital Lab |
| fournisseur3@demo.local | Ville 2 | Livraison, transport, déménagement (Premium) | Seydou Sanou, Sya Transport & Logistique | Issifou Tchakondo, Tchaoudjo Transport |
| fournisseur4@demo.local | Ville 2 | Climatisation, froid, groupes, nettoyage | Kadidia Traoré, Houet Froid Services | Rachida Ouro-Agoro, Sokodé Froid Services |

## Clients (2 par ville)

| Email | Ville | Profil | Burkina Faso | Togo |
|-------|-------|--------|--------------|------|
| client@demo.local | Ville 1 | Pharmacie (Premium) | Ibrahim Zongo, Pharmacie Wend-Kuni | Koffi Agbodjan, Pharmacie de la Paix |
| client2@demo.local | Ville 1 | Particulier | Aminata Savadogo | Edem Kpodar |
| client3@demo.local | Ville 2 | Agroalimentaire (Premium) | Issa Millogo, Karité Délices SARL | Moubarak Tchédré, Coopérative Soja Tchaoudjo |
| client4@demo.local | Ville 2 | Hôtel | Mariam Koné, Auberge Les Manguiers | Nafissatou Bawa, Hôtel Le Relais de Sokodé |

## Contenu généré

- 9 catégories de services avec leurs types et leurs questions (BTP, transport, informatique,
  maintenance, nettoyage, sécurité, événementiel, comptabilité, services à domicile).
- 16 prestations et 15 besoins à tous les stades : ouverts sans réponse, devis en attente du client,
  interventions en cours, travaux terminés avec avis.
- Les échanges de messages entre clients et prestataires, et les notes des prestataires
  calculées à partir des avis.
- Formules Premium : 15 000 FCFA (client) et 30 000 FCFA (prestataire) pour 12 mois. Elles sont mises en
  vente au Burkina Faso (paiement Orange Money), avec un paiement réussi par compte Premium.

## Modifier les données

- Tout est dans `backend/accounts/data/seed_business_data.py` (`FLAVORS` pour ce qui dépend du pays).
- Puis `python manage.py seed_db --reset` (arrêtez `runserver` avant en local).
