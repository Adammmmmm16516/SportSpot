/* ========================= src/services/authService.js ========================= */
import { signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

/**
 * Connecte un utilisateur et vérifie que son rôle correspond à l'espace demandé.
 */
export const loginAccount = async (email, password, expectedRole) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    const targetCollection = expectedRole === 'user' ? 'users' : 'gyms';
    const docRef = doc(db, targetCollection, uid);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return { uid, role: expectedRole };
    }

    const otherCollection = expectedRole === 'user' ? 'gyms' : 'users';
    const otherSnap = await getDoc(doc(db, otherCollection, uid));

    await signOut(auth);

    if (otherSnap.exists()) {
      const actualRole = expectedRole === 'user' ? 'Salle' : 'Sportif';
      throw new Error(`WRONG_WORKSPACE:${actualRole}`);
    } else {
      throw new Error('NOT_FOUND');
    }
  } catch (error) {
    if (error.message.startsWith('WRONG_WORKSPACE') || error.message === 'NOT_FOUND') {
      throw error;
    }
    
    let msg = 'Une erreur est survenue lors de la connexion.';
    if (
      error.code === 'auth/invalid-credential' ||
      error.code === 'auth/user-not-found' ||
      error.code === 'auth/wrong-password' ||
      error.code === 'auth/invalid-email'
    ) {
      msg = 'Email ou mot de passe incorrect.';
    } else if (error.code === 'auth/too-many-requests') {
      msg = 'Trop de tentatives. Réessayez plus tard.';
    } else if (error.code === 'auth/network-request-failed') {
      msg = 'Erreur réseau. Vérifiez votre connexion internet.';
    }
    
    throw new Error(msg);
  }
};

/**
 * Inscrit un nouvel utilisateur sportif avec sécurité anti-compte fantôme.
 */
export const registerUser = async (userData, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, userData.email, password);
    const user = userCredential.user;

    try {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        ...userData,
        role: 'user',
        createdAt: new Date().toISOString(),
      });
      return user;
    } catch (firestoreError) {
      await deleteUser(user);
      console.error('Erreur Firestore pendant inscription:', firestoreError);
      throw new Error('Erreur lors de la création du profil. Veuillez réessayer.');
    }
  } catch (error) {
    let msg = 'Une erreur est survenue lors de l\'inscription.';
    if (error.code === 'auth/email-already-in-use') {
      msg = 'Cet email est déjà utilisé par un autre compte.';
    } else if (error.code === 'auth/invalid-email') {
      msg = 'L\'adresse email est invalide.';
    } else if (error.code === 'auth/weak-password') {
      msg = 'Le mot de passe est trop faible (6 caractères minimum).';
    } else if (error.code === 'auth/network-request-failed') {
      msg = 'Erreur réseau. Vérifiez votre connexion internet.';
    } else if (error.message) {
      msg = error.message; 
    }
    throw new Error(msg);
  }
};

/**
 * Inscrit une nouvelle salle de sport avec sécurité anti-compte fantôme.
 */
export const registerGym = async (gymData, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, gymData.email, password);
    const user = userCredential.user;

    try {
      await setDoc(doc(db, 'gyms', user.uid), {
        uid: user.uid,
        ...gymData,
        role: 'gym',
        createdAt: new Date().toISOString(),
      });
      return user;
    } catch (firestoreError) {
      await deleteUser(user);
      console.error('Erreur Firestore pendant inscription salle:', firestoreError);
      throw new Error('Erreur lors de la création du profil Salle. Veuillez réessayer.');
    }
  } catch (error) {
    let msg = 'Une erreur est survenue lors de l\'inscription.';
    if (error.code === 'auth/email-already-in-use') {
      msg = 'Cet email est déjà utilisé par un autre compte.';
    } else if (error.code === 'auth/invalid-email') {
      msg = 'L\'adresse email est invalide.';
    } else if (error.code === 'auth/weak-password') {
      msg = 'Le mot de passe est trop faible (6 caractères minimum).';
    } else if (error.code === 'auth/network-request-failed') {
      msg = 'Erreur réseau. Vérifiez votre connexion internet.';
    } else if (error.message) {
      msg = error.message; 
    }
    throw new Error(msg);
  }
};

/**
 * Récupère le rôle de l'utilisateur de manière sécurisée sans bloquer l'UI
 * @param {string} uid 
 * @returns {Promise<string|null>} 'user', 'gym', ou null
 */
export const getUserRole = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) return 'user';

    const gymDoc = await getDoc(doc(db, 'gyms', uid));
    if (gymDoc.exists()) return 'gym';

    return null;
  } catch (error) {
    console.error('Erreur lecture role:', error);
    return null;
  }
};

/**
 * Met à jour le token de notification push de l'utilisateur
 */
export const savePushToken = async (uid, role, token) => {
  if (!uid || !token) return;
  const targetCollection = role === 'user' ? 'users' : 'gyms';
  
  try {
    await updateDoc(doc(db, targetCollection, uid), { pushToken: token });
  } catch (error) {
    console.error('Erreur sauvegarde pushToken:', error);
  }
};