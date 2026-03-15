# 📘 GYM PRO APP - SPECIFICATIONS TECHNIQUES (SOURCE OF TRUTH)

**Version :** 2.2 (Analytics & Stats Update)
**Stack :** React Native (Expo), Firebase v9 (Firestore, Storage, Auth), Lucide Icons, React Native SVG.
**Rôle :** Documentation de référence absolue pour le développement et la maintenance.

---

## 1. ARCHITECTURE GLOBALE & NAVIGATION

### 1.1 Navigation (`_layout.js`)

L'application utilise une structure `BottomTabNavigator` persistante.

- **Thème :** Dark Mode only (`#000` background, `#121212` surfaces, `#1C1C1E` cards).
- **Couleur Primaire :** `#34C759` (iOS Green).
- **Structure des Onglets :**
  1.  `feed` (Megaphone) : Mur d'actualités et communication communautaire.
  2.  `students` (Users) : CRM & Gestion de la base membres.
  3.  `index` (LayoutDashboard) : Tableau de bord central (Home), KPIs et Actions Rapides.
  4.  `stats` (BarChart3) : Analytics & Business Intelligence.
  5.  `settings` (Settings) : Administration, Configuration Salle, Offres, Horaires.

### 1.2 Principes de Sécurité & Isolation (Règles Critiques)

- **Multi-Tenant Strict :** Toutes les données sont strictement cloisonnées par `gymId` (qui équivaut à `auth.currentUser.uid`).
- **Règle d'Or :** Ne jamais requêter une collection sans filtrer par l'ID de la salle courante.
- **Auto-Réparation (Fail-Safe) :** Au chargement du Dashboard, si le document `gyms/{uid}` est introuvable, le système DOIT le recréer silencieusement avec un template par défaut pour éviter le crash (White Screen).

---

## 2. MODÈLE DE DONNÉES (FIRESTORE SCHEMA)

### A. Collections Racines

| Collection              | ID Document        | Rôle & Description                                                                            |
| :---------------------- | :----------------- | :-------------------------------------------------------------------------------------------- |
| **`gyms`**              | `{gymId}`          | **Cœur du système.** Contient la config globale (Nom, Logo, Horaires, Offres, Coachs, Merch). |
| **`users`**             | `{userId}`         | Profils des utilisateurs finaux (Sportifs). Données perso (Nom, Photo, Email).                |
| **`chats`**             | `{gymId}_{userId}` | Canaux de messagerie privée 1-on-1 entre la salle et un membre.                               |
| **`affluence`**         | `{auto-id}`        | Logs de fréquentation pour les graphiques (slot, date, userId).                               |
| **`bookings`**          | `{auto-id}`        | Réservations de terrains (Tennis/Padel/Futsal).                                               |
| **`merchReservations`** | `{auto-id}`        | Commandes de produits (Status: pending -> completed/rejected).                                |

### B. Sous-Collections (Imbriquées dans `gyms/{gymId}/`)

| Sous-collection      | Rôle              | Champs Clés & Structure                                                                                                                                                                                      |
| :------------------- | :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`posts`**          | Fil d'actu        | `type` ('standard', 'event', 'poll', 'alert', 'result'), `content`, `mediaUrl`, `likes` (array UID), `participants` (array UID), `pollOptions` (array objects), `voters` (array objects {uid, optionIndex}). |
| **`members`**        | Liaison CRM       | `userId`, `status` ('active', 'pending'), `offer` (object snapshot), `paymentCompleted` (bool), `docsCompleted` (bool), `joinedAt` (ISO String). Contient une sous-collection `coaching_sessions`.           |
| **`notifications`**  | Centre d'activité | `type` ('like', 'comment', 'event_join', 'poll_vote'), `read` (bool), `content`, `userPhoto`.                                                                                                                |
| **`attendances`**    | Historique        | `userId`, `status` ('present', 'late', 'absent'), `date` (ISO String), `checkInTime`.                                                                                                                        |
| **`sessionReviews`** | Avis cours        | `rating` (1-5), `text`, `sessionId`, `userName`.                                                                                                                                                             |
| **`interactions`**   | Analytics Vues    | `type` ('view', 'tab_click'), `date`.                                                                                                                                                                        |
| **`trackers`**       | Objectifs Stats   | `id` (string), `type` (ex: 'clothing', 'presence'), `target` (number), `currentValue` (number), `isAuto` (bool), `entries` (Array[{date, value}]).                                                           |

---

## 3. ANALYSE DÉTAILLÉE DES MODULES

### MODULE 1 : DASHBOARD (`index.js`)

**Responsabilité :** Vue d'ensemble, KPIs temps réel et traitement des tâches.

#### ⚙️ Logique Critique

1.  **Auto-Réparation :** `useEffect` initial vérifie l'existence du doc Gym. Si absent -> `setDoc` immédiat.
2.  **Gestion des Commandes (Transactionnelle) :**
    - Fonction `handleProcessOrder` : Utilise `runTransaction`.
    - _Séquence :_ Lire stock actuel dans `gyms/{uid}.merch` -> Vérifier quantité dispo -> Décrémenter stock -> Mettre à jour statut commande dans `merchReservations`.
3.  **Favoris Dynamiques :** Le composant `FavoriteDashboardCard` charge dynamiquement les widgets (Revenus, Assiduité, Merch) basés sur l'array `favorites` du document Gym.

#### 🧩 Composants Clés

- **`ActionCarousel` :** Aggrégateur de tâches (Adhésions en attente, Commandes Merch, Messages non lus). Utilise `FlatList` horizontale.
- **`AffluenceWidget` :** Rendu SVG d'une courbe de Bézier lissée représentant l'affluence prévue vs réelle.
- **`SessionWidget` :** Affichage des cours du jour. Gère l'expansion (LayoutAnimation) pour voir les inscrits et assigner des coachs.

---

### MODULE 2 : FEED (`feed.js`)

**Responsabilité :** Communication communautaire et engagement.

#### 🛠 Fonctionnalités Techniques

1.  **Types de Posts Supportés :**
    - **Standard :** Texte + Image/Vidéo.
    - **Event :** Titre, Date, Lieu + Bouton "Je participe" (gestion `participants` array).
    - **Poll (Sondage) :** Question + Options. Logique de vote unique (si vote change, supprime l'ancien et ajoute le nouveau). Stockage : `voters: [{uid, optionIndex}]`.
    - **Alert :** Design rouge urgent.
    - **Result :** Scoreboard (Team A vs Team B).
2.  **Gestion Médias :**
    - Upload via `firebase/storage` dans le chemin `posts/{gymId}/{timestamp}`.
    - Compression avant upload.
3.  **Notifications Internes :**
    - Chaque interaction (Like, Comment, Vote) déclenche `sendNotification()` qui écrit dans `gyms/{gymId}/notifications`.
4.  **ActivityModal :**
    - Affiche les notifs groupées par temps (Aujourd'hui, Cette semaine...).
    - Marque tout comme "lu" (`batch.update`) à l'ouverture.

---

### MODULE 3 : ÉLÈVES (`students.js`)

**Responsabilité :** CRM (Customer Relationship Management) et Suivi Sportif.

#### 📊 StudentStatsPanel (Moteur de Stats)

Analyse les `attendances` brutes pour générer 4 vues complexes :

1.  **Résumé KPI :** Total séances, Retards, Absences, Moyenne hebdo.
2.  **Heatmap (Calendrier) :** Grille des 30 derniers jours avec opacité couleur selon fréquence.
3.  **Courbes d'Évolution :** Graphique SVG multi-lignes (Présence, Absence, Retard) lissé (Bézier).
4.  **Historique :** Liste linéaire des passages.

#### 🔄 Synchronisation Bidirectionnelle (Consistency)

- Actions : Accepter membre, Refuser, Supprimer.
- **Technique :** Utilisation obligatoire de `WriteBatch`.
  - Mise à jour de `gyms/{gymId}/members/{memberId}`.
  - Mise à jour simultanée de `users/{userId}/memberships/{gymId}` (Côté User).

#### 🎓 CoachingSessionManager

- Sous-système permettant d'ajouter des séances privées (`coaching_sessions`) sous le document membre.
- Statuts : `proposed` -> `confirmed` / `declined`.

---

### MODULE 4 : ANALYTICS & STATS (`stats.js`)

**Responsabilité :** Business Intelligence et suivi des performances.
**Architecture :** Modèle Hybride (Trackers Manuels + Trackers Automatiques).

#### 4.1 Contrôleur Principal (`stats.js`)

- **Rôle :** Orchestrateur de données.
- **Sync Auto (Virtual Trackers) :** Écoute en temps réel les collections `members` (Revenus Abos), `merchReservations` (Ventes) et `attendances` (Passages).
- **Transformation :** Convertit ces données brutes en objets `tracker` standardisés (`isAuto: true`) injectés dans les vues graphiques.
- **Gestion Temps :** Centralise le `viewMode` (Jour, Semaine, Mois, Année) et la `selectedDate`.

#### 4.2 Sous-Systèmes (Views & Dashboards)

1.  **Revenus (`RevenueTrackerView`) :**
    - _Dash:_ Graphique en Jauge (Objectif Mensuel) + Courbes comparatives (Abos vs Merch).
    - _Features:_ Bouton "Encaissement Rapide" (+10€, +50€) pour les trackers manuels.
2.  **Assiduité (`AttendanceTrackerView`) :**
    - _Dash:_ Heatmap de fréquentation globale + Donut de répartition (Présence/Retard/Absence).
    - _Features:_ Création de compteurs spécifiques (ex: "Groupe Zumba").
3.  **Boutique (`MerchTrackerView`) :**
    - _Dash:_ Synchronisation automatique avec le catalogue `gyms/{gymId}.merch`.
    - _Features:_ Suivi des stocks, ventes par produit, chiffre d'affaires par catégorie.
4.  **Avis (`ReviewsTrackerView`) :**
    - _Dash:_ Calcul du Score NPS (Moyenne Étoiles) + Jauge de satisfaction visuelle.
    - _Data:_ Analyse la collection `sessionReviews`.

---

### MODULE 5 : RÉGLAGES (`settings.js`)

**Responsabilité :** CMS (Content Management System) de la salle.

#### 🏗 Pattern "Builder"

Utilise des sous-composants dédiés pour construire des objets JSON complexes avant l'update Firestore :

- **`HoursBuilder` :** Gère l'objet `{ monday: {open: "08:00", close: "22:00", isOpen: true}, ... }`.
- **`OffreBuilder` :** Construit un array d'objets `Offer` contenant eux-mêmes un array `Planning`.
- **`MerchModal` :** Gère le catalogue produits. Upload multiple d'images. Gestion des stocks par taille (`sizes: { S: 5, M: 2 }`).

#### 💳 Logique Partner+ (`SubscriptionModal`)

- Gère l'upgrade du plan d'abonnement de la salle (`interaction`, `partner_plus`, `stats_pro`).
- Règle Métier : Si `partner_plus` est sélectionné, l'objet `partnerOffer` (Titre + Description) est REQUIS avant validation.

---

## 4. UI/UX & DESIGN SYSTEM

### Composants Réutilisables & Styles

- **Cards :** `backgroundColor: '#1C1C1E'`, `borderRadius: 20/24`, `borderWidth: 1`, `borderColor: 'rgba(255,255,255,0.05)'`.
- **Chips & Badges :** Transparents avec couleur d'accentuation (ex: `backgroundColor: 'rgba(52, 199, 89, 0.1)'`, `color: '#34C759'`).
- **Animations :** Utilisation intensive de `LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)` pour les expansions (Accélère le rendu par rapport à Animated).
- **Listes :** `FlatList` optimisée. États vides gérés via `ListEmptyComponent` stylisé.
- **Graphiques :** `react-native-svg` utilisé pour toutes les visualisations (Courbes de Bézier, Jauges, Donuts, Heatmaps). Pas de librairie chart lourde.

---

## 5. INSTRUCTIONS DE DÉVELOPPEMENT (CURSOR CONTEXT)

1.  **Modification du Modèle :** Si un champ est ajouté dans `settings.js` (ex: nouveau champ offre), vérifier sa prise en compte dans `index.js` (Dashboard) et `students.js` (Affichage profil).
2.  **Gestion des Images :** Toujours utiliser le helper `uploadImageToFirebase` pour gérer le Blob et obtenir l'URL de téléchargement avant l'écriture en base.
3.  **Sécurité des Données :** Ne jamais écrire de code qui requête une collection racine sans clause `where("gymId", "==", auth.currentUser.uid)` ou équivalent.
4.  **Analytics :** Toute nouvelle interaction financière (vente) ou sociale (avis) doit être reflétée en temps réel dans le module `stats` via les listeners Firestore existants.
5.  **Robustesse :** Utiliser l'opérateur `?.` (Optional Chaining) systématiquement pour accéder aux propriétés profondes des objets Firestore (ex: `gymData?.features?.hasCourts`).
