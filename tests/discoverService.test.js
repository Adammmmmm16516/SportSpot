/**
 * tests/discoverService.test.js
 *
 * Couverture : src/services/discoverService.js → joinGymRequest()
 *
 * Ces tests prouvent que les correctifs [SEC-01] et [SEC-05] fonctionnent :
 *
 * [SEC-01] Validation de l'offre CÔTÉ SERVEUR
 *   → Le client ne peut passer qu'un offerId (string).
 *   → L'objet offre réel est récupéré depuis Firestore (Single Source of Truth).
 *   → Un offerId inexistant en base lève une exception → impossible d'injecter
 *     une offre manipulée (prix à 0€, durée fictive, etc.).
 *
 * [SEC-05] Écriture ATOMIQUE via writeBatch
 *   → Les deux documents (gyms/{id}/members + users/{uid}/memberships/{gymId})
 *     sont écrits dans le même batch.commit() → si l'un échoue, l'autre est
 *     annulé → aucun enregistrement orphelin possible.
 *
 * Scénarios testés :
 *  1. Pas d'utilisateur connecté → exception immédiate, aucun appel Firestore
 *  2. Inscription sans offre (type='claim') → batch.commit() une seule fois
 *  3. offerId valide trouvé dans gym.offers → offre SERVEUR stockée (pas client)
 *  4. offerId valide dans gym.partnerOffer → offerType='partner_offer' retourné
 *  5. offerId introuvable en base → exception 'Offre introuvable'
 *  6. gym introuvable en base → exception 'Salle introuvable'
 *  7. batch.commit() échoue → exception propagée (rollback atomique garanti)
 *  8. Preuve anti-injection : même si le client modifie l'offre, seule la
 *     version Firestore est persistée
 */

// ─── Mock : notificationHelper (non critique pour ces tests) ─────────────────
jest.mock('../src/utils/notificationHelper', () => ({
  notifyGym: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock : Firebase Firestore ────────────────────────────────────────────────
jest.mock('firebase/firestore', () => ({
  writeBatch: jest.fn(),
  getDoc: jest.fn(),
  doc: jest.fn((_db, ...segments) => ({ _path: segments.join('/') })),
  collection: jest.fn((_db, ...segments) => ({ _collPath: segments.join('/') })),
  addDoc: jest.fn(),
  setDoc: jest.fn(),
  serverTimestamp: jest.fn(() => ({ _serverTimestamp: true })),
}));

// ─── Imports ──────────────────────────────────────────────────────────────────
import { writeBatch, getDoc } from 'firebase/firestore';
import { notifyGym } from '../src/utils/notificationHelper';
import { joinGymRequest } from '../src/services/discoverService';

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const MOCK_USER = { uid: 'user-uid-123', email: 'sportif@test.com' };
const MOCK_GYM_ID = 'gym-abc-456';
const MOCK_GYM_NAME = 'CrossFit Paris';

/** Simule un document Firestore gym avec ses offres */
const gymDocWith = (overrides = {}) => ({
  exists: () => true,
  data: () => ({
    gymName: MOCK_GYM_NAME,
    offers: [
      { name: 'Standard', type: 'monthly', prices: { month: 45, session: 12 } },
      { name: 'Premium', type: 'monthly', prices: { month: 75, session: 20 } },
    ],
    coachingOffers: [
      { name: 'Coaching Privé', price: 80, duration: 60 },
    ],
    partnerOffer: {
      name: 'Pass Partner+',
      description: 'Accès illimité réseau',
      type: 'partner_offer',
    },
    ...overrides,
  }),
});

/** Crée un mock batch avec des spies traçables */
const createMockBatch = (commitResult = Promise.resolve(undefined)) => ({
  set: jest.fn(),
  commit: jest.fn(() => commitResult),
});

beforeEach(() => {
  jest.clearAllMocks();
});

// =============================================================================
// Tests
// =============================================================================

describe('[SEC-01] + [SEC-05] joinGymRequest — Sécurité & Atomicité', () => {

  // ─── [1] Garde-fou : utilisateur non connecté ──────────────────────────────
  it('[1] Lance une exception si user est null — aucun appel Firestore', async () => {
    await expect(
      joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, null, 'new', null)
    ).rejects.toThrow('Connectez-vous pour rejoindre.');

    // Aucune lecture ni écriture Firestore ne doit avoir eu lieu
    expect(getDoc).not.toHaveBeenCalled();
    expect(writeBatch).not.toHaveBeenCalled();
  });

  // ─── [2] Inscription sans offre — batch atomique ───────────────────────────
  it('[2] Inscription sans offre (offerId=null) → batch.set x2, batch.commit x1', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);

    await joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'claim', null);

    // Pas de getDoc car pas d'offre à valider
    expect(getDoc).not.toHaveBeenCalled();

    // ATOMICITÉ : exactement un writeBatch créé
    expect(writeBatch).toHaveBeenCalledTimes(1);

    // ATOMICITÉ : les deux documents écrits dans le même batch
    expect(mockBatch.set).toHaveBeenCalledTimes(2);
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);

    // Vérifie que le champ offer est bien 'Aucune' quand pas d'offre
    const firstSetCall = mockBatch.set.mock.calls[0][1]; // doc membres
    expect(firstSetCall.offer).toBe('Aucune');

    const secondSetCall = mockBatch.set.mock.calls[1][1]; // doc memberships
    expect(secondSetCall.offerName).toBeNull();
    expect(secondSetCall.offerType).toBeNull();
  });

  // ─── [3] SEC-01 : offre validée depuis Firestore ───────────────────────────
  it('[3] offerId valide → l\'offre stockée vient de Firestore, pas du client', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);
    getDoc.mockResolvedValue(gymDocWith());

    // Le client essaie de passer un offerId valide
    await joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'new', 'Standard');

    // Firestore DOIT avoir été lu pour valider l'offre
    expect(getDoc).toHaveBeenCalledTimes(1);

    // L'offre persistée dans le batch doit correspondre à la version SERVEUR
    const memberDoc = mockBatch.set.mock.calls[0][1];
    expect(memberDoc.offer).toMatchObject({
      name: 'Standard',
      type: 'monthly',
      prices: { month: 45, session: 12 },
    });

    // Le membership aussi doit refléter l'offre serveur
    const membershipDoc = mockBatch.set.mock.calls[1][1];
    expect(membershipDoc.offerName).toBe('Standard');
    expect(membershipDoc.offerType).toBe('monthly');

    // ATOMICITÉ vérifiée
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);
  });

  // ─── [4] SEC-01 : partner_offer → offerType retourné ──────────────────────
  it('[4] partnerOffer valide → retourne { offerType: "partner_offer" }', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);
    getDoc.mockResolvedValue(gymDocWith());

    const result = await joinGymRequest(
      MOCK_GYM_ID,
      MOCK_GYM_NAME,
      MOCK_USER,
      'new',
      'Pass Partner+'
    );

    // La valeur de retour permet à l'UI de setActiveTab('pass')
    expect(result).toEqual({ offerType: 'partner_offer' });

    const membershipDoc = mockBatch.set.mock.calls[1][1];
    expect(membershipDoc.offerType).toBe('partner_offer');
  });

  // ─── [5] SEC-01 : injection d'offre bloquée ────────────────────────────────
  it('[5] offerId introuvable en base → lève "Offre introuvable" — batch jamais commité', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);
    // La base ne contient pas l'offre "FakeOffer0€"
    getDoc.mockResolvedValue(gymDocWith());

    await expect(
      joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'new', 'FakeOffer0€')
    ).rejects.toThrow('Offre introuvable ou expirée. Veuillez rafraîchir la page.');

    // CRITIQUE : le batch ne doit jamais être commité si l'offre est invalide
    expect(mockBatch.commit).not.toHaveBeenCalled();
    expect(mockBatch.set).not.toHaveBeenCalled();
  });

  // ─── [6] Gym introuvable ───────────────────────────────────────────────────
  it('[6] Gym introuvable en base → lève "Salle introuvable"', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);
    getDoc.mockResolvedValue({ exists: () => false });

    await expect(
      joinGymRequest('ghost-gym', MOCK_GYM_NAME, MOCK_USER, 'new', 'Standard')
    ).rejects.toThrow('Salle introuvable.');

    expect(mockBatch.commit).not.toHaveBeenCalled();
  });

  // ─── [7] SEC-05 : rollback atomique si batch.commit échoue ────────────────
  it('[7] batch.commit() échoue → l\'exception est propagée (rollback automatique)', async () => {
    const networkError = new Error('Firestore: Network request failed');
    const mockBatch = createMockBatch(Promise.reject(networkError));
    writeBatch.mockReturnValue(mockBatch);
    getDoc.mockResolvedValue(gymDocWith());

    await expect(
      joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'new', 'Standard')
    ).rejects.toThrow('Firestore: Network request failed');

    // Le commit a bien été tenté (pas de short-circuit avant le commit)
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);

    // Les notifications ne doivent pas avoir été envoyées si le commit a échoué
    expect(notifyGym).not.toHaveBeenCalled();
  });

  // ─── [8] Preuve anti-injection ─────────────────────────────────────────────
  it('[8] Anti-injection : l\'objet stocké en base ne contient jamais les données client', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);
    getDoc.mockResolvedValue(gymDocWith());

    // Le client envoie l'offerId 'Premium' — on vérifie que le prix
    // vient du serveur (75€) et non d'une valeur manipulée côté client
    await joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'new', 'Premium');

    const memberDoc = mockBatch.set.mock.calls[0][1];

    // Le prix affiché est celui du document Firestore
    expect(memberDoc.offer.prices.month).toBe(75);

    // Il n'y a aucun moyen pour le client d'injecter un prix différent
    // car joinGymRequest n'accepte plus qu'un string (offerId)
    expect(typeof memberDoc.offer).toBe('object');
    expect(memberDoc.offer.name).toBe('Premium');
  });

  // ─── [9] Cohérence des champs userId / gymId ──────────────────────────────
  it('[9] Les deux documents batch contiennent les bons identifiants', async () => {
    const mockBatch = createMockBatch();
    writeBatch.mockReturnValue(mockBatch);

    await joinGymRequest(MOCK_GYM_ID, MOCK_GYM_NAME, MOCK_USER, 'claim', null);

    const memberDoc = mockBatch.set.mock.calls[0][1];
    expect(memberDoc.userId).toBe(MOCK_USER.uid);
    expect(memberDoc.userEmail).toBe(MOCK_USER.email);
    expect(memberDoc.status).toBe('pending');

    const membershipDoc = mockBatch.set.mock.calls[1][1];
    expect(membershipDoc.gymId).toBe(MOCK_GYM_ID);
    expect(membershipDoc.gymName).toBe(MOCK_GYM_NAME);
    expect(membershipDoc.status).toBe('pending');
  });
});
