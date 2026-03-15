# Spécification B-MAD : Authentification & Routage (Core)

## 1. Business (Le Besoin)

**Objectif :** Permettre aux utilisateurs de se connecter ou de s'inscrire en tant que "Sportif" ou "Salle", avec des parcours séparés et sécurisés.

**Règles Métier :**
- **Séparation des Rôles :** Un compte "Salle" ne peut pas se connecter sur l'interface "Sportif" (et inversement).
- **Onboarding Obligatoire :**
  - Le Sportif doit remplir son profil physique (Poids, Taille, Sport) et choisir une formule (Gratuit/Membership).
  - La Salle doit renseigner ses horaires, ses disciplines, ses tarifs et choisir une formule B2B.
- **Redirection :**
  - Après login Sportif -> Redirection vers `/(tabs)` (Accueil élèves).
  - Après login Salle -> Redirection vers `/(gym-tabs)` (Dashboard gérant).

## 2. Mockups (Interface)

**Écran d'Accueil (`index.js`) :**
- Deux choix clairs : "Sportif" (Icône User) vs "Salle" (Icône Dumbbell).
- Bouton "Créer un compte" ou "Se connecter".

**Formulaire Login (`login.js`) :**
- Toggle en haut pour changer de contexte (Sportif/Salle).
- Vérification : Si l'utilisateur se trompe de côté, une alerte le bloque.

**Inscription Sportif (`register-user.js`) - 3 Étapes :**
1. Identifiants (Email/Pass).
2. Profil Physique (Genre, Poids, Taille, Sport).
3. Offre (Gratuit vs Membership à 19€/mois).

**Inscription Salle (`register-gym.js`) - 6 Étapes :**
1. Catégorie principale (Combat, Fitness, etc.).
2. Identité Salle.
3. Adresse (API Gouv).
4. Offres & Planning (Gestion complexe des créneaux).
5. Coachs.
6. Offre B2B (Interaction, Partner+, Stats Pro).

## 3. Architecture (Technique & Routage)

**Fichiers Clés :**
- `app/_layout.js` : Écouteur global (`onAuthStateChanged`). Gère le "Gatekeeper" (la redirection automatique) et la sauvegarde du token de notification pour les salles.
- `src/hooks/usePushNotifications.js` : Génération du token Expo.

**Logique de Sécurité & Anti-Crash (Le "Gatekeeper") :**
- Vérification de l'existence du document dans Firestore (`users/{uid}` ou `gyms/{uid}`) au moment du login.
- Si le document n'existe pas (compte fantôme), déconnexion automatique.
- **Gestion du Routeur Expo :** Pour éviter le bug classique de boucle de redirection ou d'écrans rouges lors de la déconnexion, l'écouteur de navigation ignore délibérément le changement de `segments` dans son tableau de dépendances. La redirection à la déconnexion pointe explicitement vers `/(auth)/login` (ou `/`) pour éviter la confusion entre les différents fichiers `index.js`.

## 4. Data (Base de Données)

**Collection `users` (Sportifs) :**
- `uid`: ID unique.
- `role`: "user".
- `subscription`: `{ plan: 'free' | 'member', status: 'active' }`.
- `height`, `weight`, `favoriteSport`: Données profil.
- `isPrivate` (bool), `shareHealthData` (bool) : Données de confidentialité.

**Collection `gyms` (Salles) :**
- `uid`: ID unique.
- `role`: "gym".
- `parentCategoryId`: (ex: 'combat', 'fitness').
- `disciplines`: Array de strings.
- `subscription`: `{ plan: 'interaction' | 'partner_plus' | 'stats_pro' }`.
- `pushToken`: Token pour les notifs (mis à jour au login).