# PRODUCTION_PLAN.md — SportSpot Audit de Production
**Date d'audit :** 2026-03-15
**Auditeur :** Claude (Tech Lead + Expert QA/Sécurité)
**Stack :** React Native Expo Router · Firebase v9 · Firestore · Storage
**Maturité estimée :** 65% — Beta fermée possible, production NON.

---

## LÉGENDE
- 🔴 **CRITIQUE** — Faille de sécurité, crash potentiel, fuite de données. Bloquer le déploiement.
- 🟠 **IMPORTANT** — Bug logique, dead link, feature incomplète selon specs.
- 🟡 **MINEUR / OPTIM** — Design system non respecté, refacto, performance.

---

## PILIER 1 — SÉCURITÉ & FIREBASE

### 🔴 [SEC-01] Injection d'offre dans `finalizeJoin()` — `app/gym-details/[id].js`
**Problème :** L'objet `selectedOffer` est construit côté client et envoyé tel quel dans Firestore (`/users/{uid}/memberships/{gymId}`). Un utilisateur malveillant peut injecter un objet avec `price: "0€"`, `duration: 9999`, etc.
**Risque :** Fraude commerciale, bypass du système de paiement.
**Correction :**
1. Dans `finalizeJoin()`, ne stocker que l'`offerId` (string) dans Firestore.
2. Valider côté règles Firestore que `offerId` existe bien dans `/gyms/{gymId}` avant d'accepter l'écriture.
3. Ou, fetch l'offre depuis Firestore juste avant d'écrire, sans passer par le state React.

---

### 🔴 [SEC-02] Aucune règle Firebase Storage — `storage.rules` inexistant
**Problème :** Aucun fichier `storage.rules` n'est présent dans le projet. Par défaut Firebase Storage autorise **toutes les lectures et écritures** si les règles n'ont pas été définies manuellement dans la console.
**Risque :** N'importe qui peut uploader ou télécharger des fichiers (photos de profil, médias de posts).
**Correction :**
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /users/{userId}/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    match /gyms/{gymId}/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == gymId;
    }
  }
}
```

---

### 🔴 [SEC-03] Upload de fichiers sans validation — `src/utils/uploadHelper.js`
**Problème :** `uploadImageToFirebase()` n'effectue aucune vérification sur le fichier avant de l'uploader.
**Risques :**
- Upload d'un fichier de plusieurs Go → déni de service et dépassement du quota Storage.
- Upload d'un exécutable renommé `.jpg` → risque de sécurité.

**Correction :**
```javascript
// Avant uploadBytes(), ajouter :
if (blob.size > 5 * 1024 * 1024) {
  throw new Error('Fichier trop volumineux (max 5 Mo)');
}
const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4'];
if (!allowedTypes.includes(blob.type)) {
  throw new Error('Type de fichier non autorisé');
}
```

---

### 🔴 [SEC-04] Règles Firestore — sous-collections exposées en lecture publique
**Problème :** Dans `firestore.rules`, la règle wildcard `match /{document=**}` est soit absente soit trop permissive sur les sous-collections (posts, members, attendances).
**Risque :** N'importe qui peut lire la liste des membres d'une salle, leurs présences, leurs avis.
**Correction :** Ajouter des règles explicites pour chaque sous-collection :
```
match /gyms/{gymId}/members/{memberId} {
  allow read: if request.auth != null &&
    (request.auth.uid == gymId || request.auth.uid == memberId);
  allow write: if request.auth != null && request.auth.uid == gymId;
}
match /gyms/{gymId}/attendances/{doc} {
  allow read: if request.auth != null &&
    (request.auth.uid == gymId || request.auth.uid == resource.data.userId);
  allow write: if request.auth != null && request.auth.uid == gymId;
}
```

---

### 🔴 [SEC-05] `joinGymRequest()` non-atomique — `src/services/discoverService.js`
**Problème :** La fonction effectue deux écritures séparées (une dans `/gyms/{gymId}/members`, une dans `/users/{uid}/memberships/{gymId}`) sans `writeBatch`. Si la deuxième échoue, un enregistrement orphelin reste dans la collection `members` de la salle.
**Risque :** Incohérence de données, utilisateur bloqué sans appartenir à la salle côté user.
**Correction :** Envelopper les deux `set/addDoc` dans un `writeBatch` :
```javascript
const batch = writeBatch(db);
batch.set(doc(db, 'gyms', gymId, 'members', uid), memberData);
batch.set(doc(db, 'users', uid, 'memberships', gymId), membershipData);
await batch.commit();
```

---

### 🟠 [SEC-06] Filtrage des salles entièrement côté client — `app/(tabs)/discover.js`
**Problème :** `getDocs(collection(db, 'gyms'))` charge **toutes** les salles de la base avant de filtrer en mémoire.
**Risque :** Crash mémoire si le nombre de salles dépasse ~500. Coût Firestore inutile.
**Correction court terme :** Ajouter des clauses `where` Firestore sur les catégories de sport ou la région avant de télécharger.
**Correction long terme :** Intégrer Algolia ou Typesense pour la recherche géographique.

---

### 🟠 [SEC-07] Clé de configuration Firebase exposée en clair — `src/config/firebase.js`
**Problème :** Les clés `apiKey`, `appId`, etc. sont en dur dans le code source.
**Note :** Pour Firebase, les clés client sont semi-publiques par design, mais doivent être protégées par les règles Firestore/Storage (voir SEC-02, SEC-04). Migrer vers des variables d'environnement avec `expo-constants` est une bonne pratique.
**Correction :** Utiliser `app.config.js` + `process.env.FIREBASE_API_KEY` via EAS Secrets.

---

## PILIER 2 — ROUTAGE & LINKING (Expo Router)

### 🟠 [ROUTE-01] Vérification du Gatekeeper pour la déconnexion
**Fichier :** `app/_layout.js`
**Problème à vérifier :** Le `setTimeout(100ms)` avant `router.replace()` est une rustine. Si l'état Firebase change rapidement (ex. token expiré), plusieurs redirections peuvent s'enchaîner.
**Action :** Ajouter un flag `isNavigating` pour ne pas déclencher plusieurs `replace()` simultanément.

---

### 🟠 [ROUTE-02] Écrans non audités — liens potentiellement morts
Les fichiers suivants n'ont **pas pu être entièrement audités** et peuvent contenir des `router.push()` vers des routes inexistantes :
- `app/gym-details/edit.js`
- `app/calendar/index.js`
- `app/(tabs)/settings.js`
- `app/(auth)/(gym-tabs)/settings.js`

**Action :** Lire chaque fichier et vérifier que chaque `router.push('/...')` correspond à un fichier existant dans `app/`.

---

### 🟡 [ROUTE-03] Deep linking non implémenté
**Problème :** `app.json` définit `scheme: "sportspot"` mais aucun handler de deep link n'est configuré dans `_layout.js`.
**Impact :** Les liens partagés (ex: `sportspot://gym-details/abc`) ne fonctionneront pas.
**Action :** Configurer `linking` dans `app/_layout.js` avec Expo Router.

---

## PILIER 3 — ROBUSTESSE DES DONNÉES & LOGIQUE

### 🔴 [DATA-01] Plusieurs fonctions d'écriture critiques sans `try/catch`
**Problème :** Des appels `addDoc()`, `setDoc()`, `updateDoc()` ne sont pas enveloppés dans un bloc `try/catch`. Un échec réseau silencieux laisse l'UI dans un état incohérent.
**Fichiers suspects :** `app/(auth)/(gym-tabs)/feed.js`, `app/gym-details/[id].js`
**Correction :** Chaque appel Firestore en écriture doit avoir un `try/catch` avec :
1. Rollback de l'état React optimiste.
2. Affichage d'un message d'erreur utilisateur (toast ou alert).

---

### 🟠 [DATA-02] Absence d'UI optimiste avec rollback sur les likes/interactions
**Problème :** Les toggles (likes de posts, participation à des événements) attendent la réponse Firestore avant de mettre à jour l'UI. Cela crée une latence perceptible.
**Règle CLAUDE.md :** "Pour les toggles, les likes ou les check-ins, mettre à jour l'état React *avant* l'appel Firestore."
**Correction pattern :**
```javascript
const previousState = isLiked;
setIsLiked(!isLiked); // Optimistic
try {
  await togglePostLike(gymId, postId, userId, isLiked);
} catch (e) {
  setIsLiked(previousState); // Rollback
  Alert.alert('Erreur', 'Action impossible, réessayez.');
}
```
**Fichiers concernés :** `app/(auth)/(gym-tabs)/feed.js`, `app/gym-details/[id].js`

---

### 🟠 [DATA-03] Incohérence de nom de collection — avis utilisateurs
**Problème :** `src/services/userGymsService.js` écrit les avis dans `/gyms/{gymId}/reviews`, mais la spec `gym-tabs.md` et le code de lecture utilisent `/gyms/{gymId}/sessionReviews`.
**Risque :** Les avis écrits ne sont jamais lus → fonctionnalité silencieusement cassée.
**Correction :** Uniformiser sur `sessionReviews` dans `userGymsService.js`.

---

### 🟠 [DATA-04] Suppression d'un membre sans nettoyage des sous-collections
**Problème :** Lors de la suppression d'un membre (via `removeStudent()`), les sous-collections `/gyms/{gymId}/members/{memberId}/coaching_sessions` ne sont pas supprimées.
**Risque :** Accumulation de données orphelines, coût Firestore croissant.
**Correction :** Implémenter une Cloud Function déclenchée sur `onDocumentDelete` pour nettoyer les sous-collections.

---

### 🟡 [DATA-05] Requêtes de messages sans `limit()` — `app/(tabs)/gyms.js`
**Problème :** La requête de comptage des messages non lus ne spécifie pas de `limit()`.
**Impact :** Si un chat a 10 000 messages, toute la collection est téléchargée.
**Correction :** Ajouter `limit(100)` ou utiliser un champ `unreadCount` incrémenté côté serveur.

---

### 🟡 [DATA-06] Chargement séquentiel des gyms dans `useUserDashboard.js`
**Problème :** Les données des salles sont chargées avec un `for...of` loop (séquentiel) au lieu de `Promise.all` (parallèle).
**Impact :** 5 abonnements = 5 requêtes × ~300ms = ~1.5s de chargement inutile.
**Correction :**
```javascript
const gymDocs = await Promise.all(
  memberships.map(m => getDoc(doc(db, 'gyms', m.gymId)))
);
```

---

## PILIER 4 — PERFORMANCE & UI

### 🟠 [UI-01] Composant natif `Image` utilisé au lieu de `expo-image`
**Règle CLAUDE.md :** "Utiliser `expo-image` au lieu de l'Image native de React Native pour la gestion du cache."
**Fichiers en infraction :**
- `app/(tabs)/discover.js`
- `app/(tabs)/gyms.js`
- `app/(auth)/(gym-tabs)/feed.js`
- `app/gym-details/[id].js`
- `app/chat/[id].js`

**Correction :**
```javascript
// Remplacer :
import { Image } from 'react-native';
// Par :
import { Image } from 'expo-image';
// Et ajouter :
<Image cachePolicy="memory-disk" contentFit="cover" ... />
```

---

### 🟡 [UI-02] Couleurs codées en dur — violation du Design System
**Règle CLAUDE.md :** "INTERDICTION FORMELLE d'utiliser des couleurs en dur"
**Violations détectées :**

| Fichier | Ligne approx. | Valeur | Remplacement suggéré |
|---|---|---|---|
| `app/(tabs)/discover.js` | ~37 | `'#007AFF'` (couleur sport) | Ajouter `theme.colors.sportAquatique` |
| `app/(tabs)/discover.js` | ~38 | `'#FF2D55'` (couleur sport) | Ajouter `theme.colors.sportDanse` |
| `app/(tabs)/discover.js` | ~39 | `'#FF9500'` (couleur sport) | Ajouter `theme.colors.sportOutdoor` |
| `app/(auth)/(gym-tabs)/index.js` | ~65 | `'#333'` | `theme.colors.card` |
| `app/(auth)/(gym-tabs)/feed.js` | ~75 | `'#333'` | `theme.colors.card` |
| `app/gym-details/[id].js` | ~193 | `'#333'` | `theme.colors.card` |

**Action :** Ajouter les couleurs manquantes dans `src/theme/theme.js` (palette de sports), puis remplacer toutes les occurrences.

---

### 🟡 [UI-03] Duplication de la fonction `getSvgPath()` (graphiques Bézier)
**Problème :** La fonction de calcul des courbes SVG est copiée-collée dans au moins 3 fichiers : `app/(auth)/(gym-tabs)/students.js`, `app/gym-details/[id].js`, et potentiellement d'autres.
**Action :** Extraire vers `src/utils/chartUtils.js` et importer depuis cet emplacement.

---

### 🟡 [UI-04] "God Component" — `app/gym-details/[id].js` (800+ lignes)
**Problème :** Un seul fichier gère 6+ onglets (Feed, Planning, Map, Merch, Team, Avis).
**Impact :** Difficile à maintenir, risque de re-renders inutiles sur tout le composant.
**Action (référencée dans TECH_DEBT.md) :** Découper en :
- `src/components/gym-detail/GymFeedTab.js`
- `src/components/gym-detail/GymPlanningTab.js`
- `src/components/gym-detail/GymMerchTab.js`
- `src/components/gym-detail/GymTeamTab.js`

---

## PILIER 5 — FEATURES INCOMPLÈTES

### 🟠 [FEAT-01] Aucun test unitaire ni E2E fonctionnel
**Problème :** Jest est configuré mais aucun fichier `*.test.js` n'existe. Les fichiers Maestro (`tests/gym-flow.yaml`, `tests/user-flow.yaml`) sont présents mais potentiellement vides.
**Risque :** Toute régression passe en production sans être détectée.
**Actions minimales avant production :**
- [ ] Test unitaire : `authService.loginAccount()` (workspace mismatch)
- [ ] Test unitaire : `discoverService.joinGymRequest()` (atomicité)
- [ ] Test unitaire : parsing des dates (Timestamp / Date / ISO)
- [ ] E2E Maestro : parcours inscription utilisateur → rejoindre salle
- [ ] E2E Maestro : parcours gérant → valider QR → exporter stats

---

### 🟠 [FEAT-02] Calendrier global non audité — `app/calendar/index.js`
**Problème :** Ce fichier existe mais n'a pas été audité. Si c'est une feature mentionnée dans les specs, vérifier qu'elle est complète et liée depuis `app/(tabs)/index.js`.
**Action :** Lire le fichier, vérifier le routing, supprimer ou compléter.

---

### 🟠 [FEAT-03] Suppression en cascade absente (Cloud Functions)
**Problème :** Quand un gérant supprime un membre, les sous-collections Firestore (`coaching_sessions`, etc.) restent en base indéfiniment.
**TECH_DEBT.md** le mentionne explicitement.
**Action :** Créer une Cloud Function `onDocumentDeleted` pour `/gyms/{gymId}/members/{memberId}`.

---

### 🟡 [FEAT-04] Compteurs non atomiques — agrégation manuelle
**Problème :** Les statistiques (nombre de membres, revenus totaux) sont calculées côté client en téléchargeant toutes les données. Avec 1000+ membres, c'est un crash garanti.
**Action :** Implémenter des compteurs distribués Firebase ou des Cloud Functions d'agrégation déclenchées sur `onCreate`/`onDelete`.

---

### 🟡 [FEAT-05] Push notifications — vérifier le cycle complet
**Fichier :** `src/hooks/usePushNotifications.js`
**Action :** Vérifier que le token Expo est bien sauvegardé après login (`savePushToken()`) ET qu'il est correctement utilisé lors de l'envoi depuis `notificationHelper.js`. Tester sur device physique (les simulateurs ne supportent pas les push).

---

## CHECKLIST DE DÉPLOIEMENT (PRÉ-PRODUCTION)

### Sécurité (Bloqueants)
- [ ] 🔴 [SEC-01] Corriger l'injection d'offre dans `finalizeJoin()`
- [ ] 🔴 [SEC-02] Créer et déployer `storage.rules`
- [ ] 🔴 [SEC-03] Ajouter validation taille + MIME dans `uploadHelper.js`
- [ ] 🔴 [SEC-04] Sécuriser les sous-collections Firestore (members, attendances)
- [ ] 🔴 [SEC-05] Ajouter `writeBatch` dans `joinGymRequest()`

### Stabilité
- [ ] 🔴 [DATA-01] Ajouter `try/catch` + rollback sur toutes les écritures critiques
- [ ] 🟠 [DATA-02] Implémenter UI optimiste sur les likes et participations
- [ ] 🟠 [DATA-03] Uniformiser la collection des avis → `sessionReviews`
- [ ] 🟠 [ROUTE-02] Auditer les fichiers non lus pour dead links
- [ ] 🟠 [UI-01] Migrer tous les `Image` natifs vers `expo-image`

### Qualité
- [ ] 🟠 [FEAT-01] Ajouter tests unitaires pour les services critiques
- [ ] 🟠 [DATA-06] Paralléliser les requêtes dans `useUserDashboard.js`
- [ ] 🟡 [UI-02] Remplacer toutes les couleurs en dur par `theme.colors`
- [ ] 🟡 [UI-03] Extraire `getSvgPath()` dans `src/utils/chartUtils.js`
- [ ] 🟡 [DATA-05] Ajouter `limit()` aux requêtes de messages

### Avant lancement public
- [ ] 🟠 [SEC-06] Implémenter filtrage serveur pour la découverte de salles
- [ ] 🟠 [SEC-07] Migrer les clés Firebase vers EAS Secrets / variables d'env
- [ ] 🟠 [DATA-04] Cloud Function pour suppression en cascade des membres
- [ ] 🟡 [UI-04] Découper `gym-details/[id].js` en sous-composants
- [ ] 🟡 [FEAT-04] Compteurs d'agrégation côté serveur
- [ ] 🟡 [ROUTE-03] Configurer le deep linking

---

## RÉSUMÉ EXÉCUTIF

| Pilier | Statut | Blocants prod |
|---|---|---|
| Sécurité & Firebase | 🔴 INSUFFISANT | 5 critiques |
| Routage & Linking | 🟡 FONCTIONNEL | 0 critique, 2 à vérifier |
| Robustesse des données | 🟠 PARTIEL | 1 critique, 3 importants |
| Performance & UI | 🟡 ACCEPTABLE | 0 critique, 1 important |
| Features complètes | 🟠 PARTIEL | 0 critique, 3 importants |

**Verdict : NON prêt pour la production.**
Avec les 5 correctifs 🔴 CRITIQUE appliqués, l'application peut être déployée en **beta fermée**.
Les items 🟠 IMPORTANT doivent être résolus avant toute **beta publique**.
