/* ========================= app/(auth)/login.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useState, useEffect } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react-native';
import { loginAccount } from '../../src/services/authService';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [role, setRole] = useState(params.initialRole || 'user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    if (params.initialRole) {
      setRole(params.initialRole);
    }
  }, [params.initialRole]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/'); 
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      return Alert.alert('Erreur', 'Veuillez remplir tous les champs');
    }

    setLoading(true);
    try {
      // Appel propre et isolé au service métier
      await loginAccount(email, password, role);
      
      // Si on arrive ici, le login est un succès.
      // Le _layout.js va détecter le changement d'auth et faire la redirection automatiquement.
      
    } catch (error) {
      console.log('Login error:', error);
      
      // Gestion spécifique des erreurs métier renvoyées par le service
      if (error.message.startsWith('WRONG_WORKSPACE')) {
        const actualRole = error.message.split(':')[1];
        Alert.alert(
          'Mauvais espace',
          `Ce compte est enregistré comme ${actualRole}. Veuillez changer d'onglet en haut.`
        );
      } else if (error.message === 'NOT_FOUND') {
        Alert.alert(
          'Compte introuvable',
          'Aucun profil ne correspond à cet identifiant dans cet espace.'
        );
      } else {
        // Erreurs Firebase classiques formatées par le service
        Alert.alert('Échec de connexion', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#0C0C0C', '#1A1A1A', '#2D2D2D']} style={styles.gradient}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safe}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.content}
          >
            <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
              <ArrowLeft color="#FFF" size={24} />
            </TouchableOpacity>

            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Text style={styles.logoIcon}>S</Text>
              </View>
              <Text style={styles.brandName}>Connexion</Text>
              <Text style={styles.brandTagline}>
                Accédez à votre espace {role === 'user' ? 'Sportif' : 'Pro'}
              </Text>
            </View>

            <View style={styles.selectorContainer}>
              <TouchableOpacity
                style={[styles.selectorTab, role === 'user' && styles.activeTab]}
                onPress={() => setRole('user')}
              >
                <Text style={[styles.selectorText, role === 'user' && styles.activeTabText]}>
                  Sportif
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.selectorTab, role === 'gym' && styles.activeTab]}
                onPress={() => setRole('gym')}
              >
                <Text style={[styles.selectorText, role === 'gym' && styles.activeTabText]}>
                  Salle / Club
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.form}>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Mot de passe"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                />
                <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                  {showPass ? (
                    <EyeOff color="rgba(255,255,255,0.4)" size={20} />
                  ) : (
                    <Eye color="rgba(255,255,255,0.4)" size={20} />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.loginButton, loading && { opacity: 0.7 }]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.loginButtonText}>Se connecter</Text>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.footer}
              onPress={() =>
                router.push(role === 'user' ? '/(auth)/register-user' : '/(auth)/register-gym')
              }
            >
              <Text style={styles.footerText}>
                Pas de compte ?{' '}
                <Text style={styles.greenText}>
                  Créer un profil {role === 'user' ? 'Sportif' : 'Salle'}
                </Text>
              </Text>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  backBtn: {
    position: 'absolute',
    top: 20,
    left: 24,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  header: { alignItems: 'center', marginBottom: 40 },
  logoCircle: {
    width: 70,
    height: 70,
    borderRadius: 20,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  logoIcon: { fontSize: 36, fontWeight: '900', color: '#000' },
  brandName: { fontSize: 30, fontWeight: 'bold', color: '#FFF', letterSpacing: 0.5 },
  brandTagline: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 5 },

  selectorContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 4,
    marginBottom: 30,
  },
  selectorTab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 14 },
  activeTab: { backgroundColor: '#34C759' },
  selectorText: { color: 'rgba(255,255,255,0.6)', fontWeight: '600', fontSize: 14 },
  activeTabText: { color: '#000', fontWeight: '700' },

  form: { width: '100%' },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    height: 56,
  },
  input: { flex: 1, paddingHorizontal: 16, color: '#FFF', fontSize: 16, height: '100%' },
  eyeBtn: { paddingHorizontal: 16 },

  loginButton: {
    backgroundColor: '#34C759',
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  loginButtonText: { color: '#000', fontSize: 18, fontWeight: '700' },

  footer: { marginTop: 30, alignItems: 'center' },
  footerText: { color: 'rgba(255,255,255,0.6)', fontSize: 14 },
  greenText: { color: '#34C759', fontWeight: '700' },
});