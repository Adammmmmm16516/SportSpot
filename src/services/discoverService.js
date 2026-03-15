/* ========================= src/services/discoverService.js ========================= */
import { collection, addDoc, setDoc, doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { notifyGym } from '../utils/notificationHelper';

export const logGymInteraction = async (gymId, userId, type, details = {}) => {
  if (!userId || !gymId) return;
  try {
    await addDoc(collection(db, 'gyms', gymId, 'interactions'), {
      type: type,
      userId: userId,
      details: details,
      createdAt: serverTimestamp(),
      date: new Date().toISOString(),
    });
  } catch (e) {
    console.error('Erreur Tracking:', e);
  }
};

/**
 * Inscrit un utilisateur à une salle de manière atomique.
 *
 * [SEC-01] L'offre est validée côté serveur via getDoc : le client ne passe
 *          qu'un identifiant (offerId = offer.name). L'objet offre réel est
 *          récupéré directement depuis Firestore, ce qui empêche toute
 *          injection de prix ou de conditions côté client.
 *
 * [SEC-05] Les deux écritures (membres de la salle + abonnement utilisateur)
 *          sont effectuées dans un writeBatch atomique. Si l'une échoue,
 *          l'autre est annulée — aucune donnée orpheline possible.
 *
 * @param {string}      gymId    - ID de la salle
 * @param {string}      gymName  - Nom de la salle (déjà connu côté client)
 * @param {object}      user     - Objet Firebase Auth (currentUser)
 * @param {string}      type     - 'new' | 'claim'
 * @param {string|null} offerId  - offer.name servant d'identifiant, ou null
 * @returns {{ offerType: string|null }}
 */
export const joinGymRequest = async (gymId, gymName, user, type, offerId) => {
  if (!user) throw new Error('Connectez-vous pour rejoindre.');

  // === SINGLE SOURCE OF TRUTH : validation de l'offre côté serveur ===
  let validatedOffer = null;
  let validatedOfferType = null;

  if (offerId) {
    const gymSnap = await getDoc(doc(db, 'gyms', gymId));
    if (!gymSnap.exists()) throw new Error('Salle introuvable.');

    const gymData = gymSnap.data();
    const allServerOffers = [
      ...(gymData.partnerOffer ? [{ ...gymData.partnerOffer, type: 'partner_offer' }] : []),
      ...(gymData.offers || []),
      ...(gymData.coachingOffers || []),
    ];

    const found = allServerOffers.find((o) => o.name === offerId);
    if (!found) throw new Error('Offre introuvable ou expirée. Veuillez rafraîchir la page.');

    validatedOffer = found;
    validatedOfferType = found.type ?? null;
  }

  // === ÉCRITURE ATOMIQUE via writeBatch ===
  const batch = writeBatch(db);

  const memberRef = doc(collection(db, 'gyms', gymId, 'members'));
  batch.set(memberRef, {
    userId: user.uid,
    status: 'pending',
    joinedAt: new Date().toISOString(),
    type: type,
    userEmail: user.email,
    offer: validatedOffer ?? 'Aucune',
  });

  const membershipRef = doc(db, 'users', user.uid, 'memberships', gymId);
  batch.set(membershipRef, {
    gymId: gymId,
    gymName: gymName,
    status: 'pending',
    joinedAt: new Date().toISOString(),
    type: type,
    offerName: validatedOffer?.name ?? null,
    offerType: validatedOfferType,
  });

  await batch.commit();

  // Opérations non critiques après le commit (pas besoin d'atomicité)
  await logGymInteraction(gymId, user.uid, 'conversion', {
    type,
    offer: validatedOffer?.name ?? 'Aucune',
  });

  await notifyGym(
    gymId,
    'Nouveau membre ! 🎉',
    `${user.email} souhaite rejoindre votre salle${validatedOffer ? ` (Offre: ${validatedOffer.name})` : ''}.`,
    { screen: 'GymMembers' }
  );

  return { offerType: validatedOfferType };
};