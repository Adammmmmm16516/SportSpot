/* ========================= src/services/gymStudentsService.js ========================= */
import { doc, writeBatch, deleteDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';

export const updateDocumentStatus = async (gymId, student) => {
  const batch = writeBatch(db);
  const newStatus = !student.docsCompleted;
  
  batch.update(doc(db, 'gyms', gymId, 'members', student.id), { docsCompleted: newStatus });
  batch.update(doc(db, 'users', student.userId, 'memberships', gymId), { docsCompleted: newStatus });
  
  await batch.commit();
  return newStatus;
};

export const updatePaymentStatus = async (gymId, student) => {
  const batch = writeBatch(db);
  const newStatus = !student.paymentCompleted;
  
  batch.update(doc(db, 'gyms', gymId, 'members', student.id), { paymentCompleted: newStatus });
  batch.update(doc(db, 'users', student.userId, 'memberships', gymId), { paymentCompleted: newStatus });
  
  await batch.commit();
  return newStatus;
};

export const acceptStudentRequest = async (gymId, student) => {
  const batch = writeBatch(db);
  const joinedAt = new Date().toISOString();
  
  batch.update(doc(db, 'gyms', gymId, 'members', student.id), { status: 'active', joinedAt });
  batch.update(doc(db, 'users', student.userId, 'memberships', gymId), { status: 'active', joinedAt });
  
  await batch.commit();
};

export const removeStudent = async (gymId, student) => {
  const batch = writeBatch(db);
  
  batch.delete(doc(db, 'gyms', gymId, 'members', student.id));
  batch.delete(doc(db, 'users', student.userId, 'memberships', gymId));
  
  await batch.commit();
};

export const addCoachingSession = async (gymId, student, sessionData) => {
  await addDoc(collection(db, 'gyms', gymId, 'members', student.id, 'coaching_sessions'), {
    ...sessionData,
    createdAt: serverTimestamp(),
  });
};

export const deleteCoachingSession = async (gymId, studentId, sessionId) => {
  await deleteDoc(doc(db, 'gyms', gymId, 'members', studentId, 'coaching_sessions', sessionId));
};