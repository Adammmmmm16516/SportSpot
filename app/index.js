/* ========================= app/index.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Users, Dumbbell, Info } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

export default function WelcomeScreen() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState('user');

  // Inscription avec chemins stricts
  const handleContinue = () => {
    if (selectedRole === 'user') {
      router.push('/(auth)/register-user');
    } else {
      router.push('/(auth)/register-gym');
    }
  };

  // Connexion avec chemin strict (sécurise le routage en production)
  const handleLogin = () => {
    router.push({ pathname: '/(auth)/login', params: { initialRole: selectedRole } });
  };

  const descriptions = {
    user: 'Comparez les salles, réservez vos séances, suivez vos performances et progressez.',
    gym: 'Gérez vos abonnés, vos plannings, vos coachs et boostez votre visibilité.',
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient
        colors={['#000000', '#0C0C0C', '#1A1A1A']}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.brandName}>SportSpot</Text>
            <Text style={styles.brandSubtitle}>Choisissez votre espace</Text>
          </View>

          <View style={styles.selectionRow}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setSelectedRole('user')}
              style={styles.choiceWrapper}
            >
              <View style={[styles.circle, selectedRole === 'user' && styles.activeBorder]}>
                <Users
                  size={50}
                  color={selectedRole === 'user' ? '#34C759' : 'rgba(255,255,255,0.3)'}
                  strokeWidth={2.5}
                />
              </View>
              <Text style={[styles.choiceLabel, selectedRole === 'user' && styles.activeLabel]}>
                Sportif
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setSelectedRole('gym')}
              style={styles.choiceWrapper}
            >
              <View style={[styles.circle, selectedRole === 'gym' && styles.activeBorder]}>
                <Dumbbell
                  size={50}
                  color={selectedRole === 'gym' ? '#34C759' : 'rgba(255,255,255,0.3)'}
                  strokeWidth={2.5}
                />
              </View>
              <Text style={[styles.choiceLabel, selectedRole === 'gym' && styles.activeLabel]}>
                Salle
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.descriptionBox}>
            <View style={styles.infoIconWrapper}>
              <Info size={20} color="#34C759" />
            </View>
            <View style={styles.textWrapper}>
              <Text style={styles.descriptionText}>
                {selectedRole === 'user' ? descriptions.user : descriptions.gym}
              </Text>
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleContinue}
              activeOpacity={0.8}
            >
              <Text style={styles.continueButtonText}>
                Créer un compte {selectedRole === 'user' ? 'Sportif' : 'Pro'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.loginLink} onPress={handleLogin} activeOpacity={0.7}>
              <Text style={styles.loginLinkText}>
                Déjà membre ? <Text style={styles.loginLinkBold}>Se connecter</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20 },
  header: { alignItems: 'center', marginTop: 40 },
  brandName: { fontSize: 42, fontWeight: '900', color: '#34C759', letterSpacing: 1 },
  brandSubtitle: { fontSize: 16, color: 'rgba(255,255,255,0.5)', marginTop: 5, fontWeight: '500' },

  selectionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    gap: 30,
  },
  choiceWrapper: { alignItems: 'center' },
  circle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 16,
  },
  activeBorder: { borderColor: '#34C759', backgroundColor: 'rgba(52, 199, 89, 0.1)' },
  choiceLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 16, fontWeight: '600' },
  activeLabel: { color: '#FFF', fontWeight: '700' },

  descriptionBox: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 20,
    borderRadius: 20,
    width: width * 0.88,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    minHeight: 90,
  },
  infoIconWrapper: { marginRight: 16 },
  textWrapper: { flex: 1 },
  descriptionText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 22 },

  footer: { width: '100%', paddingHorizontal: 24, marginBottom: 10 },
  continueButton: {
    backgroundColor: '#34C759',
    width: '100%',
    padding: 20,
    borderRadius: 18,
    alignItems: 'center',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  continueButtonText: { color: '#000', fontSize: 18, fontWeight: '800' },

  loginLink: { marginTop: 20, alignSelf: 'center', padding: 10 },
  loginLinkText: { color: 'rgba(255,255,255,0.5)', fontSize: 15 },
  loginLinkBold: { color: '#FFF', fontWeight: '700' },
});