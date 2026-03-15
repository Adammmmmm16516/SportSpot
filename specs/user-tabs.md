# Spécifications Techniques : Espace Sportif (User Tabs) - NIVEAU EXPERT

## 1. BUSINESS (Règles Métier & Scope)

**Objectif Global :** Application compagnon pour le sportif (Découverte, Gestion abonnements, Réservations, Suivi perso).
**Utilisateur Cible :** Pratiquant (B2C).

**Règles d'Or (Critical Business Rules) :**

1.  **Multi-Salles :** Un utilisateur peut être membre de plusieurs salles simultanément. La collection pivot est `users/{uid}/memberships`.
2.  **Agenda Unifié :** L'écran "Ma Journée" doit agréger 3 sources de temps différentes (Cours collectifs, Coachings privés, Réservations terrains) en une seule timeline chronologique.
3.  **Logique d'Adhésion :**
    - _New Join :_ Création d'une demande `pending`.
    - _Already Member :_ Réclamation d'un compte existant (Link).
    - _Partner+ :_ Les salles "Premium" ont des offres mises en avant et un badge distinctif.

---

## 2. MOCKUPS (Interface & UX)

**Structure de Navigation :** `BottomTabNavigator`

- `Découvrir` (Gauche) : Moteur de recherche avancé (Liste/Carte).
- `Mes Salles` (Gauche-Centre) : Liste des abonnements & Chat.
- `Ma Journée` (Centre - Highlighted) : Agenda, KPI perso, News agrégées.
- `Stats` (Droite-Centre) : Suivi de présence global.
- `Réglages` (Droite) : Profil, Santé, Facturation.

### UX Patterns Critiques :

- **Carte Extensible (`GymExpandableCard`) :** Dans `discover.js`, chaque carte de salle peut s'ouvrir ("Accordéon") pour révéler des onglets internes (Offres, Planning, Team) sans changer de page.
- **Map Interactive (`GymMap`) :** Utilisation de `react-native-maps` avec clustering (futur) et style sombre (`DARK_MAP_STYLE`).
- **Gamification (`MapTab.js`) :** Visualisation de la progression du membre sous forme de carte SVG (Chemin sinueux avec niveaux).

---

## 3. ARCHITECTURE (Logique Technique)

### Pattern "Smart Agenda" (Module Index)

Le fichier `index.js` agit comme un agrégateur de données :

1.  Récupère toutes les `memberships` actives.
2.  Pour chaque salle, télécharge la configuration `offers` et filtre le `planning`.
3.  Télécharge les `bookings` (Terrains).
4.  Télécharge les `coaching_sessions` (Privé).
5.  **Merge & Sort :** Fusionne les 3 tableaux et trie par `startTime`.

### Pattern "Polymorphic Feed" (Détail Salle)

Le composant `PostCard` (`[id].js`) adapte son rendu selon le type de post :

- `result` -> Affiche un tableau de score.
- `event` -> Affiche un bouton RSVP (Je participe).
- `poll` -> Affiche des barres de vote interactives.

---

## 4. DATA (Modèle de Données & Collections)

**Racine Utilisateur :** `users/{uid}/`

### A. MODULE MA JOURNÉE (`index.js`)

**Lecture (Read) :**

- `users/{uid}/memberships` (Liste des IDs de salles).
- `bookings` (Query: `userId == uid` & `date == Today`).
- `gyms/{gymId}/attendances` (Pour vérifier si l'user a déjà scanné).

### B. MODULE DÉCOUVRIR (`discover.js`)

**Collection Source :** `gyms` (Lecture globale).
**Filtres Client-Side :**

- Le code télécharge tout (`getDocs`) puis filtre en JS sur : `disciplines`, `amenities`, `price`, `location`.
- _Note Performance :_ À migrer vers Algolia si > 1000 salles.

### C. MODULE DÉTAIL SALLE (`[id].js`)

Ce fichier est un "God Component" qui gère 10 onglets de données.
**Sous-collections Firestore interrogées :**

1.  `gyms/{id}/posts` (Feed).
2.  `gyms/{id}/sessionReviews` (Avis).
3.  `gyms/{id}/members` (Statut membre).
4.  `affluence` (Fréquentation temps réel pour l'onglet Horaires).
5.  `merchReservations` (Commandes boutique).

### D. MODULE STATS (`stats.js`)

**Agrégation :**
Calcul local des KPIs (Taux de présence) en lisant `gyms/{gymId}/attendances` avec un filtre `where("userId", "==", uid)`.

---

## 5. SÉCURITÉ & ROBUSTESSE

- **Upload Média :** Les photos de profil (`settings.js`) passent par `firebase/storage` avec redimensionnement automatique.
- **Transactions :** L'adhésion (`finalizeJoin`) écrit dans `gyms` ET `users` simultanément.
- **Isolation :** Les chats sont sécurisés par ID composite `${gymId}_${userId}`.
