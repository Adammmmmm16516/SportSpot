/* ========================= app/_layout.js ========================= */
import { Stack, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../src/config/firebase';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { getUserRole, savePushToken } from '../src/services/authService';

export default function RootLayout() {
  const router = useRouter();
  
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const { expoPushToken } = usePushNotifications();

  // 1. ÉCOUTE DE L'AUTH
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        const role = await getUserRole(currentUser.uid);
        setUserRole(role);

        if (role && expoPushToken) {
          savePushToken(currentUser.uid, role, expoPushToken);
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      
      if (initializing) setInitializing(false);
    });

    return unsubscribe;
  }, [expoPushToken]);

  // 2. GESTION DE LA NAVIGATION (ANTI-CRASH ABSOLU)
  useEffect(() => {
    if (initializing) return;

    // Le setTimeout permet de laisser l'écran se fermer proprement
    setTimeout(() => {
      if (!user) {
        // LE FIX EST ICI : On redirige explicitement vers Login 
        // Ça empêche Expo Router de confondre tes deux fichiers "index.js" !
        router.replace({ pathname: '/(auth)/login', params: { initialRole: 'user' } });
      } else if (user && userRole) {
        // Connexion réussie -> on va vers l'espace correspondant
        if (userRole === 'user') {
          router.replace('/(tabs)');
        } else if (userRole === 'gym') {
          router.replace('/(gym-tabs)');
        }
      }
    }, 100);

  }, [user, userRole, initializing]); // ⚠️ On ne surveille PLUS les segments !

  // Écran de chargement
  if (initializing) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#34C759" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#000' } }} />
    </View>
  );
}