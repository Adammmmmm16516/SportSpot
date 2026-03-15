# 🛠 DETTE TECHNIQUE & SÉCURITÉ (À CORRIGER AVANT PROD)

Ce document liste les failles connues et les améliorations à apporter avant la mise en ligne sur l'App Store / Play Store.

## 🚨 SÉCURITÉ CRITIQUE (Priorité Haute)

### 1. Règles Firestore (Database)

- **Fichier :** `firestore.rules`
- **État actuel :** Mode développement (`allow read, write: if true;` pour certaines collections).
- **Action :** Verrouiller l'écriture. Seul le propriétaire d'un document (userId ou gymId) doit pouvoir le modifier.
- **Prompt Cursor :** "Applique les règles de sécurité strictes pour Firestore basées sur l'authentification Firebase pour les collections users et gyms."

### 2. Règles Storage (Images/Vidéos)

- **Fichier :** `firebase.storage.rules` (à créer sur la console)
- **État actuel :** Aucune restriction de taille ou de type.
- **Risque :** Un utilisateur peut upload un fichier de 1Go ou un exécutable.
- **Action :** Limiter la taille (ex: max 5MB) et le type (image/_, video/_).
- **Code Client :** Ajouter une vérification `fileSize` dans `feed.js` et `settings.js` avant l'upload.

### 3. Validation des Données (Merch & Prix)

- **Fichier :** `settings.js` (MerchModal)
- **Problème :** Les données sont envoyées directement via `updateDoc`. Un utilisateur malin pourrait injecter des prix négatifs ou du HTML.
- **Action :**
  - Option 1 (Rapide) : Ajouter des règles Firestore `.validate()`.
  - Option 2 (Pro) : Passer par une Cloud Function pour créer/modifier les articles sensibles.

## ⚡️ OPTIMISATION & PERFORMANCES (Priorité Moyenne)

### 4. Suppression en Cascade (Nettoyage)

- **Fichier :** `students.js`
- **Problème :** La suppression d'un élève se fait côté client (téléphone). Si l'app crash pendant l'opération, des données orphelines restent.
- **Action :** Créer un Trigger Firestore (Cloud Function `onDelete`) qui nettoie automatiquement les sous-collections quand un user est supprimé.

### 5. Calcul des Stats

- **Fichier :** `stats.js`
- **Problème :** L'app télécharge TOUTES les ventes pour calculer le total (coûteux en lecture BDD).
- **Action :** Implémenter des "Compteurs Distribués" ou des agrégations server-side qui mettent à jour un champ `totalRevenue` dans le document de la salle à chaque vente.

## 🧪 TESTS MANQUANTS

### 6. Tests E2E (Parcours Critiques)

- **Action :** Créer les scénarios Maestro pour :
  - Le flux d'inscription complet (Gym).
  - La création d'un post dans le Feed.
  - L'acceptation d'un élève.

  ## 🎨 UI & PERFORMANCE (Gym Tabs)

### 7. Optimisation des Stats (`stats.js`)

- **Problème :** Le fichier `stats.js` télécharge _toutes_ les collections (`members`, `merchReservations`, `attendances`) pour calculer les totaux côté client.
- **Risque :** Avec beaucoup de données, l'app sera lente au démarrage.
- **Action Cursor :** "Refactorise la logique de stats pour utiliser des compteurs atomiques ou des requêtes d'agrégation Firestore (`count()`, `sum()`)."

### 8. Duplication de Code Mathématique (DRY)

- **Fichier :** Tous les `...Dashboard.js`
- **Problème :** Les fonctions `p2c`, `drawArc`, `getSvgPath` sont copiées-collées dans 7 fichiers.
- **Action Cursor :** "Extrais toutes les fonctions mathématiques SVG dans un fichier utilitaire `src/utils/chartUtils.js` et importe-les dans les Dashboards."

### 9. Memoization des Graphiques SVG

- **Fichier :** `stats.js` et Dashboards
- **Problème :** Les graphiques sont recalculés à chaque render.
- **Action Cursor :** "Enveloppe les calculs de `curvesData` et `data` dans des `useMemo` et utilise `React.memo` pour les composants Dashboard."

### 10. Gestion des Images Lourde

- **Fichier :** `settings.js`, `feed.js`
- **Problème :** Affichage d'images pleine résolution sans cache optimisé.
- **Action Cursor :** "Implémente `expo-image` avec `cachePolicy='memory-disk'`."

## 📱 ESPACE SPORTIF (User Tabs)

### 11. Refactoring "God Component" (`[id].js`)

- **Problème :** Le fichier `app/gym-details/[id].js` fait plus de 800 lignes. Il contient toute la logique de 10 onglets (Feed, Map, Planning, Merch...).
- **Risque :** Impossible à maintenir. Une modif sur le Merch peut casser le Feed.
- **Action Cursor :** "Découpe `[id].js` en sous-composants : `GymFeedTab.js`, `GymPlanningTab.js`, `GymMerchTab.js` et déplace-les dans `src/components/gym-details/`."

### 12. Performance Filtrage (`discover.js`)

- **Problème :** Le filtrage des salles se fait côté client (`gyms.filter(...)`) après avoir téléchargé TOUTE la collection `gyms`.
- **Risque :** Crash mémoire si > 500 salles.
- **Action Cursor :** "Implémente un filtrage hybride : Requêtes Firestore composées pour les critères simples (Ville, Sport) + Filtre client pour les critères complexes (Prix dynamique)."

### 13. N+1 Queries (`index.js`)

- **Problème :** `MaJourneeScreen` boucle sur chaque adhésion (`for...of`) pour télécharger les plannings un par un.
- **Action Cursor :** "Utilise `Promise.all` pour paralléliser les requêtes, ou mieux, crée une Cloud Function `getDailyAgenda` qui renvoie tout le JSON pré-calculé."

### 14. Sécurité Join (`[id].js`)

- **Problème :** La fonction `finalizeJoin` permet à l'utilisateur de définir lui-même l'objet `offer` dans son document membre.
- **Risque :** Un utilisateur pourrait s'injecter une offre "Prix: 0€" manuellement.
- **Action :** Validation backend (Firestore Rules) pour vérifier que l'offre copiée existe vraiment dans le catalogue de la salle.
