/**
 * tests/auth.test.js
 *
 * Couverture : src/services/authService.js
 *
 * Scénarios testés :
 *  1. loginAccount — succès en tant que Sportif
 *  2. loginAccount — succès en tant que Gérant
 *  3. loginAccount — WRONG_WORKSPACE : un gérant tente l'espace Sportif
 *  4. loginAccount — WRONG_WORKSPACE : un sportif tente l'espace Gérant
 *  5. loginAccount — NOT_FOUND : compte absent des deux collections
 *  6. loginAccount — mauvais mot de passe (Firebase auth/invalid-credential)
 *  7. loginAccount — trop de tentatives (auth/too-many-requests)
 *  8. loginAccount — erreur réseau (auth/network-request-failed)
 *  9. registerUser — succès
 * 10. registerUser — Firestore échoue → deleteUser appelé (anti-compte fantôme)
 * 11. registerGym   — succès
 * 12. registerGym   — Firestore échoue → deleteUser appelé (anti-compte fantôme)
 * 13. getUserRole   — retourne 'user' si doc existe dans /users
 * 14. getUserRole   — retourne 'gym' si doc existe dans /gyms
 * 15. getUserRole   — retourne null si introuvable
 * 16. getUserRole   — retourne null si Firestore lance une exception (pas de crash)
 * 17. GATEKEEPER : signOut appelé si WRONG_WORKSPACE (isolation des espaces)
 */

// ─── Mocks Firebase Auth ──────────────────────────────────────────────────────
jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  deleteUser: jest.fn(),
  getAuth: jest.fn(),
  initializeAuth: jest.fn(),
  getReactNativePersistence: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));

// ─── Mocks Firebase Firestore ─────────────────────────────────────────────────
jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(),
  doc: jest.fn((_db, ...pathSegments) => ({ _path: pathSegments.join('/') })),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  collection: jest.fn((_db, ...pathSegments) => ({ _path: pathSegments.join('/') })),
  writeBatch: jest.fn(() => ({ set: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) })),
}));

// ─── Imports ──────────────────────────────────────────────────────────────────
import {
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  deleteUser,
} from 'firebase/auth';
import { getDoc, setDoc } from 'firebase/firestore';
import {
  loginAccount,
  registerUser,
  registerGym,
  getUserRole,
} from '../src/services/authService';

// ─── Helpers ──────────────────────────────────────────────────────────────────
/** Crée un snapshot Firestore simulant un document existant */
const existingDoc = (data = {}) => ({ exists: () => true, data: () => data });
/** Crée un snapshot Firestore simulant un document absent */
const missingDoc = () => ({ exists: () => false, data: () => null });

beforeEach(() => {
  jest.clearAllMocks();
  signOut.mockResolvedValue(undefined);
});

// =============================================================================
// loginAccount
// =============================================================================

describe('loginAccount', () => {
  it('[1] Succès — Sportif se connecte sur l\'espace Sportif', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'uid-sportif' } });
    // Premier getDoc : /users/uid-sportif → existe
    getDoc.mockResolvedValue(existingDoc({ role: 'user', email: 'sportif@test.com' }));

    const result = await loginAccount('sportif@test.com', 'password123', 'user');

    expect(result).toEqual({ uid: 'uid-sportif', role: 'user' });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('[2] Succès — Gérant se connecte sur l\'espace Gérant', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'uid-gym' } });
    // Premier getDoc : /gyms/uid-gym → existe
    getDoc.mockResolvedValue(existingDoc({ role: 'gym', email: 'gym@test.com' }));

    const result = await loginAccount('gym@test.com', 'password123', 'gym');

    expect(result).toEqual({ uid: 'uid-gym', role: 'gym' });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('[3] WRONG_WORKSPACE — Un gérant tente l\'espace Sportif → GATEKEEPER bloque', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'uid-gym' } });
    // 1er getDoc : /users/uid-gym → absent (ce n'est pas un sportif)
    // 2ème getDoc : /gyms/uid-gym  → existe (c'est bien un gérant)
    getDoc
      .mockResolvedValueOnce(missingDoc())  // /users → absent
      .mockResolvedValueOnce(existingDoc({ role: 'gym' })); // /gyms → existe

    await expect(loginAccount('gym@test.com', 'password123', 'user')).rejects.toThrow(
      'WRONG_WORKSPACE:Salle'
    );

    // Le signOut DOIT être appelé pour protéger l'espace Sportif
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('[4] WRONG_WORKSPACE — Un sportif tente l\'espace Gérant → GATEKEEPER bloque', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'uid-sportif' } });
    // 1er getDoc : /gyms/uid-sportif → absent
    // 2ème getDoc : /users/uid-sportif → existe
    getDoc
      .mockResolvedValueOnce(missingDoc())   // /gyms → absent
      .mockResolvedValueOnce(existingDoc({ role: 'user' })); // /users → existe

    await expect(loginAccount('sportif@test.com', 'password123', 'gym')).rejects.toThrow(
      'WRONG_WORKSPACE:Sportif'
    );

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('[5] NOT_FOUND — Compte absent des deux collections', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'uid-fantome' } });
    // Les deux getDoc retournent missingDoc
    getDoc.mockResolvedValue(missingDoc());

    await expect(loginAccount('fantome@test.com', 'password123', 'user')).rejects.toThrow(
      'NOT_FOUND'
    );

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('[6] Mauvais mot de passe → message lisible en français', async () => {
    const firebaseError = new Error();
    firebaseError.code = 'auth/invalid-credential';
    signInWithEmailAndPassword.mockRejectedValue(firebaseError);

    await expect(loginAccount('user@test.com', 'wrong', 'user')).rejects.toThrow(
      'Email ou mot de passe incorrect.'
    );
  });

  it('[7] Trop de tentatives → message d\'attente', async () => {
    const firebaseError = new Error();
    firebaseError.code = 'auth/too-many-requests';
    signInWithEmailAndPassword.mockRejectedValue(firebaseError);

    await expect(loginAccount('user@test.com', 'pass', 'user')).rejects.toThrow(
      'Trop de tentatives. Réessayez plus tard.'
    );
  });

  it('[8] Erreur réseau → message réseau', async () => {
    const firebaseError = new Error();
    firebaseError.code = 'auth/network-request-failed';
    signInWithEmailAndPassword.mockRejectedValue(firebaseError);

    await expect(loginAccount('user@test.com', 'pass', 'user')).rejects.toThrow(
      'Erreur réseau. Vérifiez votre connexion internet.'
    );
  });
});

// =============================================================================
// registerUser
// =============================================================================

describe('registerUser', () => {
  it('[9] Succès — crée l\'utilisateur Auth puis le document Firestore', async () => {
    const mockFirebaseUser = { uid: 'new-uid', email: 'new@test.com' };
    createUserWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    setDoc.mockResolvedValue(undefined);

    const result = await registerUser({ email: 'new@test.com', firstName: 'Adam' }, 'password123');

    expect(result).toEqual(mockFirebaseUser);
    expect(setDoc).toHaveBeenCalledTimes(1);
    // Vérifie que le rôle est bien forcé à 'user' (pas manipulable par le client)
    expect(setDoc.mock.calls[0][1]).toMatchObject({ role: 'user', uid: 'new-uid' });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('[10] Anti-compte fantôme — Firestore échoue → deleteUser est appelé', async () => {
    const mockFirebaseUser = { uid: 'ghost-uid' };
    createUserWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    setDoc.mockRejectedValue(new Error('Firestore quota exceeded'));

    await expect(
      registerUser({ email: 'ghost@test.com' }, 'password123')
    ).rejects.toThrow('Erreur lors de la création du profil. Veuillez réessayer.');

    // CRITIQUE : deleteUser doit être appelé pour éviter le compte Auth orphelin
    expect(deleteUser).toHaveBeenCalledWith(mockFirebaseUser);
  });
});

// =============================================================================
// registerGym
// =============================================================================

describe('registerGym', () => {
  it('[11] Succès — crée le gérant Auth puis le document Firestore', async () => {
    const mockFirebaseUser = { uid: 'new-gym-uid', email: 'gym@test.com' };
    createUserWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    setDoc.mockResolvedValue(undefined);

    const result = await registerGym({ email: 'gym@test.com', gymName: 'CrossFit Paris' }, 'password123');

    expect(result).toEqual(mockFirebaseUser);
    expect(setDoc).toHaveBeenCalledTimes(1);
    // Vérifie que le rôle est bien forcé à 'gym'
    expect(setDoc.mock.calls[0][1]).toMatchObject({ role: 'gym', uid: 'new-gym-uid' });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('[12] Anti-compte fantôme — Firestore échoue → deleteUser est appelé', async () => {
    const mockFirebaseUser = { uid: 'ghost-gym-uid' };
    createUserWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    setDoc.mockRejectedValue(new Error('Permission denied'));

    await expect(
      registerGym({ email: 'ghost-gym@test.com' }, 'password123')
    ).rejects.toThrow('Erreur lors de la création du profil Salle. Veuillez réessayer.');

    // CRITIQUE : l'utilisateur Auth orphelin doit être supprimé
    expect(deleteUser).toHaveBeenCalledWith(mockFirebaseUser);
  });
});

// =============================================================================
// getUserRole
// =============================================================================

describe('getUserRole', () => {
  it('[13] Retourne "user" si le document existe dans /users', async () => {
    getDoc.mockResolvedValueOnce(existingDoc({ role: 'user' }));

    const role = await getUserRole('uid-abc');
    expect(role).toBe('user');
  });

  it('[14] Retourne "gym" si absent de /users mais présent dans /gyms', async () => {
    getDoc
      .mockResolvedValueOnce(missingDoc()) // /users → absent
      .mockResolvedValueOnce(existingDoc({ role: 'gym' })); // /gyms → existe

    const role = await getUserRole('uid-gym');
    expect(role).toBe('gym');
  });

  it('[15] Retourne null si introuvable dans les deux collections', async () => {
    getDoc.mockResolvedValue(missingDoc());

    const role = await getUserRole('uid-unknown');
    expect(role).toBeNull();
  });

  it('[16] Retourne null sans crash si Firestore lance une exception', async () => {
    getDoc.mockRejectedValue(new Error('Network error'));

    // NE DOIT PAS rejeter la promesse — doit retourner null silencieusement
    const role = await getUserRole('uid-broken');
    expect(role).toBeNull();
  });
});

// =============================================================================
// GATEKEEPER — Isolation des espaces (règle CLAUDE.md)
// =============================================================================

describe('GATEKEEPER — Isolation B2C / B2B', () => {
  it('[17] Un gérant ne peut jamais accéder à l\'espace Sportif sans déconnexion', async () => {
    signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'gym-uid' } });
    getDoc
      .mockResolvedValueOnce(missingDoc())          // /users → absent
      .mockResolvedValueOnce(existingDoc({ role: 'gym' })); // /gyms → existe

    let thrownError = null;
    try {
      await loginAccount('gym@test.com', 'pass', 'user');
    } catch (e) {
      thrownError = e;
    }

    // La faille critique : l'erreur doit contenir WRONG_WORKSPACE
    expect(thrownError).not.toBeNull();
    expect(thrownError.message).toContain('WRONG_WORKSPACE');

    // La déconnexion Firebase DOIT avoir eu lieu avant de lever l'erreur
    // (empêche un état auth valide sans rôle correct)
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
