/* ========================= src/services/userService.js ========================= */
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

export const getUserProfile = async (uid) => {
  const userDoc = await getDoc(doc(db, 'users', uid));
  return userDoc.exists() ? userDoc.data() : null;
};

export const getUserMemberships = async (uid) => {
  const memSnap = await getDocs(collection(db, 'users', uid, 'memberships'));
  const activeMemberships = memSnap.docs
    .filter((d) => d.data().status === 'active')
    .map((d) => ({
      gymId: d.data().gymId,
      gymName: d.data().gymName || 'Salle',
      offerName: d.data().offerName,
    }));

  const enriched = await Promise.all(
    activeMemberships.map(async (m) => {
      if (m.gymName === 'Salle') {
        const g = await getDoc(doc(db, 'gyms', m.gymId));
        if (g.exists()) m.gymName = g.data().gymName;
      }
      return m;
    })
  );
  return enriched;
};