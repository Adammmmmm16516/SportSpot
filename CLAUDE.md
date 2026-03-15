# 🤖 COMMANDES ET RÈGLES POUR CLAUDE (CLAUDE.md)

## 1. CONTEXTE DU PROJET (SPORTSPOT)
- **Description :** Application mobile React Native (Expo) à double interface : B2C (Sportifs) et B2B (Gérants de salles de sport).
- **Stack Technique :** Expo Router (Fichier-based routing), Firebase v9 (Auth, Firestore, Storage), `expo-image` (pour le cache), `lucide-react-native` (Icônes), `react-native-svg` (Graphiques).
- **Documentation :** TOUJOURS lire les fichiers dans le dossier `docs/` (ou `specs/`) avant de proposer une modification d'architecture majeure.

## 2. RÈGLES DE ROUTAGE (EXPO ROUTER)
- **Gatekeeper (`app/_layout.js`) :** L'application possède un routage strict basé sur le rôle Firestore (`user` ou `gym`). 
  - Les sportifs vont dans `app/(tabs)`.
  - Les gérants vont dans `app/(gym-tabs)`.
- **Règle absolue :** Ne JAMAIS créer de liens croisés entre ces deux espaces.
- **Déconnexion :** Toute déconnexion doit rediriger vers `/` ou `/(auth)/login` de manière sécurisée sans provoquer d'erreurs "Unmatched route".

## 3. RÈGLES DE DESIGN & UI (STRICT)
- **Thème Central :** TOUTES les couleurs doivent provenir de `src/theme/theme.js` (ex: `theme.colors.primary`, `theme.colors.card`). **INTERDICTION FORMELLE** d'utiliser des couleurs en dur (ex: `#FFF`, `#121212`, `rgba(...)`) dans les composants.
- **Composants d'UI :** - Utiliser `LinearGradient` avec `theme.colors.backgroundGradient` pour les fonds d'écran principaux.
  - Utiliser `expo-image` au lieu de l'Image native de React Native pour la gestion du cache.
  - Utiliser `LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)` pour les accordéons et vues extensibles.

## 4. RÈGLES DE BASE DE DONNÉES (FIREBASE FIRESTORE)
- **Optimistic UI :** Pour les toggles, les likes ou les check-ins, mettre à jour l'état React *avant* l'appel Firestore. Gérer le "rollback" dans le bloc `catch` en cas d'erreur.
- **WriteBatch :** Toute action qui modifie deux collections liées (ex: Rejoindre une salle = modifier `users` ET `gyms`) DOIT utiliser un `writeBatch` pour garantir l'atomicité.
- **Nettoyage des IDs :** Les IDs de documents générés à partir de variables (comme l'heure `10:30`) doivent être nettoyés avec `.replace(/[^a-zA-Z0-9]/g, '')`.
- **Parsing des Dates :** Firestore peut renvoyer des `Timestamp`, des `Date` JS ou des `Strings`. Le code doit TOUJOURS vérifier et normaliser le format de date avant de le manipuler (surtout dans `stats.js`).

## 5. COMPORTEMENT ATTENDU DE CLAUDE (RÈGLES D'IA)
- **Ne casse pas ce qui marche :** Si on te demande d'ajouter une feature, ne réécris pas l'intégralité du fichier en supprimant des fonctions existantes.
- **Fichiers complets :** Quand tu génères un composant, fournis le code complet et fonctionnel, sans commentaires du type `// ... reste du code`.
- **Diagnostic avant action :** Si la demande est vague, fais une analyse (Audit) et propose un plan d'action (`.md`) avant de modifier le code de toi-même.
- **Sécurité d'abord :** Assure-toi que les requêtes Firestore sont filtrées (`where`) selon l'ID de la salle ou de l'utilisateur courant pour éviter les fuites de données.