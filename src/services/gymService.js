/* ========================= src/services/gymService.js ========================= */
import { doc, getDoc, collection, query, where, getDocs, addDoc, serverTimestamp, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

const getStartDateForFrequency = (frequency) => {
  const now = new Date();
  if (frequency === 'weekly') {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); 
    const startOfWeek = new Date(now.setDate(diff));
    startOfWeek.setHours(0, 0, 0, 0);
    return startOfWeek.toISOString();
  }
  if (frequency === 'monthly') {
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  }
  if (frequency === 'yearly') {
    return new Date(now.getFullYear(), 0, 1).toISOString();
  }
  return new Date(0).toISOString();
};

export const validateQRPass = async (gymId, gymData, qrPayloadString) => {
  const payload = JSON.parse(qrPayloadString);
  const { uid, gymId: targetGymId, timestamp } = payload;

  if (!uid || !targetGymId || !timestamp) throw new Error('Format de QR Code invalide.');
  if (Date.now() - timestamp > 300000) throw new Error('Ce pass a expiré. Demandez au membre de rafraîchir son application.');
  if (targetGymId !== gymId) throw new Error("Ce pass n'est pas destiné à votre salle.");

  if (gymData?.subscription?.plan !== 'partner_plus') {
    throw new Error("Votre abonnement ne vous permet pas d'accepter des Pass Partner+.");
  }
  
  const offerConfig = gymData?.partnerOffer;
  if (!offerConfig || !offerConfig.targetOfferId) {
    throw new Error('Veuillez configurer votre offre Partner+ dans vos réglages pour valider ce pass.');
  }

  const limit = parseInt(offerConfig.limit) || 1;
  const frequency = offerConfig.frequency || 'once';
  const isoStartDate = getStartDateForFrequency(frequency);

  const attendanceRef = collection(db, 'gyms', gymId, 'attendances');
  const q = query(attendanceRef, where('userId', '==', uid), where('type', '==', 'partner_pass'));
  const snap = await getDocs(q);

  const scansInPeriod = snap.docs.filter((d) => d.data().date >= isoStartDate);

  if (scansInPeriod.length >= limit) {
    const freqLabel = frequency === 'weekly' ? 'cette semaine' : frequency === 'monthly' ? 'ce mois-ci' : frequency === 'yearly' ? 'cette année' : 'au total';
    throw new Error(`Limite atteinte ! Ce membre a déjà utilisé ses ${limit} séance(s) d'essai ${freqLabel}. Proposez-lui un abonnement régulier.`);
  }

  const userDoc = await getDoc(doc(db, 'users', uid));
  if (!userDoc.exists()) throw new Error('Utilisateur introuvable.');
  const userData = userDoc.data();

  await addDoc(attendanceRef, {
    userId: uid,
    userName: `${userData.firstName} ${userData.lastName || ''}`.trim(),
    userPhoto: userData.photoURL || null,
    status: 'present',
    date: new Date().toISOString(),
    checkInTime: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    type: 'partner_pass',
    createdAt: serverTimestamp(),
  });

  return {
    name: `${userData.firstName} ${userData.lastName || ''}`.trim(),
    photo: userData.photoURL,
    count: scansInPeriod.length + 1,
    limit: limit,
    freqLabel: frequency === 'weekly' ? '/ sem.' : frequency === 'monthly' ? '/ mois' : frequency === 'yearly' ? '/ an' : 'au total',
  };
};

export const processMerchTransaction = async (gymId, orderId, itemId, size, quantity, action) => {
  await runTransaction(db, async (transaction) => {
    const gymRef = doc(db, 'gyms', gymId);
    const gymDoc = await transaction.get(gymRef);
    if (!gymDoc.exists()) throw new Error('Gym not found');
    
    if (action === 'accept') {
      const merchList = gymDoc.data().merch || [];
      const itemIndex = merchList.findIndex((m) => m.id === itemId);
      if (itemIndex !== -1) {
        const item = merchList[itemIndex];
        const currentStock = parseInt(item.sizes[size] || 0);
        if (currentStock < quantity) throw new Error('Stock insuffisant pour valider cette commande.');
        item.sizes[size] = currentStock - quantity;
        merchList[itemIndex] = item;
        transaction.update(gymRef, { merch: merchList });
      }
    }
    
    const orderRef = doc(db, 'merchReservations', orderId);
    const newStatus = action === 'accept' ? 'completed' : 'rejected';
    transaction.update(orderRef, { status: newStatus, processedAt: serverTimestamp() });
  });
};

export const assignCoachesToSession = async (gymId, gymData, sessionData, selectedCoaches) => {
  const updatedOffers = gymData.offers.map((offer) => {
    if (offer.name === sessionData.sourceOffer) {
      return {
        ...offer,
        planning: offer.planning.map((session) => {
          if (session.day === sessionData.day && session.startTime === sessionData.startTime) {
            return { ...session, coaches: selectedCoaches };
          }
          return session;
        }),
      };
    }
    return offer;
  });
  await updateDoc(doc(db, 'gyms', gymId), { offers: updatedOffers });
};