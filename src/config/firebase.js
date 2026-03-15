import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage'; // AJOUTER CET IMPORT
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: 'AIzaSyBssL0Cj8aO5LGhrogSklaODoAs7fZ3ykg',
  authDomain: 'sportspot-a54e2.firebaseapp.com',
  projectId: 'sportspot-a54e2',
  storageBucket: 'sportspot-a54e2.firebasestorage.app',
  messagingSenderId: '206196545585',
  appId: '1:206196545585:web:6ef239484c88349bde5d10',
  measurementId: 'G-D6GDK0YHDV',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage),
  });
} catch (e) {
  auth = getAuth(app);
}

const db = getFirestore(app);
const storage = getStorage(app); // INITIALISER STORAGE

export { auth, db, storage }; // EXPORTER STORAGE
export default app;
