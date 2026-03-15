/* ========================= src/services/userGymsService.js ========================= */
import { collection, doc, writeBatch, query, where, getDocs, addDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../config/firebase';

export const leaveGym = async (gymId) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Utilisateur non connecté");

  const batch = writeBatch(db);
  
  // 1. Retirer la salle des abonnements de l'utilisateur
  batch.delete(doc(db, 'users', user.uid, 'memberships', gymId));
  
  // 2. Retirer l'utilisateur de la liste des membres de la salle
  const q = query(collection(db, 'gyms', gymId, 'members'), where('userId', '==', user.uid));
  const snap = await getDocs(q);
  snap.forEach((d) => batch.delete(d.ref));
  
  await batch.commit();
};

export const submitGymReview = async (gymId, rating, comment) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Utilisateur non connecté");

  const userDoc = await getDoc(doc(db, 'users', user.uid));
  const userData = userDoc.exists() ? userDoc.data() : {};

  await addDoc(collection(db, 'gyms', gymId, 'reviews'), {
    userId: user.uid,
    userName: userData.firstName || 'Membre',
    userPhoto: userData.photoURL || null,
    rating: rating,
    comment: comment,
    createdAt: new Date(),
  });
};