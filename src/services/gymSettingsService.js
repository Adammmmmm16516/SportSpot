/* ========================= src/services/gymSettingsService.js ========================= */
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../config/firebase';

export const updateGymProfile = async (gymId, payload) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, payload);
};

export const updateNotificationSettings = async (gymId, settings) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, { notificationSettings: settings });
};

export const updateSubscriptionPlan = async (gymId, plan, partnerOffer = null) => {
  const gymRef = doc(db, 'gyms', gymId);
  const payload = { 'subscription.plan': plan };
  if (plan === 'partner_plus' && partnerOffer) {
    payload.partnerOffer = partnerOffer;
  }
  await updateDoc(gymRef, payload);
};

export const addMerchItem = async (gymId, item) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, { merch: arrayUnion(item) });
};

export const removeMerchItem = async (gymId, item) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, { merch: arrayRemove(item) });
};

export const addRegistrationDocument = async (gymId, document) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, { registrationDocuments: arrayUnion(document) });
};

export const removeRegistrationDocument = async (gymId, document) => {
  const gymRef = doc(db, 'gyms', gymId);
  await updateDoc(gymRef, { registrationDocuments: arrayRemove(document) });
};