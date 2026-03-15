/* ========================= app/(auth)/register-user.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  User,
  Mail,
  Lock,
  Check,
  ArrowLeft,
  ChevronRight,
  Scale,
  Ruler,
  Users as GenderIcon,
  Trophy,
  Zap,
  Crown,
} from 'lucide-react-native';
import React, { useState, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { registerUser } from '../../src/services/authService';

const { height } = Dimensions.get('window');

const CustomDropdown = ({ label, icon: Icon, value, options, onSelect }) => {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <TouchableOpacity
        style={styles.inputContainer}
        activeOpacity={0.8}
        onPress={() => setVisible(true)}
      >
        <View style={styles.iconWrapper}>
          <Icon size={20} color={value ? '#34C759' : 'rgba(255,255,255,0.4)'} />
        </View>
        <View style={styles.textInputWrapper}>
          <Text style={[styles.dropdownText, value && styles.textActive]}>{value || label}</Text>
        </View>
        <View style={styles.rightIconWrapper}>
          <ChevronRight size={20} rotation={90} color="rgba(255,255,255,0.3)" />
        </View>
      </TouchableOpacity>
      <Modal transparent visible={visible} animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          onPress={() => setVisible(false)}
          activeOpacity={1}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIndicator} />
              <Text style={styles.modalTitle}>{label}</Text>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    onSelect(item);
                    setVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, item === value && styles.textGreen]}>
                    {item}
                  </Text>
                  {item === value && <Check size={18} color="#34C759" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export default function RegisterUser() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Animation
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Step 1 : Auth
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Step 2 : Profil
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [heightValue, setHeightValue] = useState('');
  const [sport, setSport] = useState('');
  const [address, setAddress] = useState('');

  // Step 3 : Pricing
  const [selectedPlan, setSelectedPlan] = useState('free'); // 'free' or 'member'

  const genders = ['Homme', 'Femme', 'Non-binaire'];
  const sports = [
    'Musculation',
    'Fitness / Cardio',
    'Crossfit',
    'Running',
    'Football',
    'Boxe / MMA',
    'Yoga / Pilates',
    'Natation',
    'Autre',
  ];

  const animateTransition = (callback) => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: -50, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      callback();
      slideAnim.setValue(50);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.poly(4)),
        }),
      ]).start();
    });
  };

  const handleNextStep1 = () => {
    if (!email || !password || password !== confirmPassword)
      return Alert.alert('Erreur', 'Veuillez vérifier vos accès.');
    animateTransition(() => setStep(2));
  };

  const handleNextStep2 = () => {
    if (!firstName || !lastName || !gender || !weight || !heightValue)
      return Alert.alert('Profil incomplet', 'Veuillez remplir les informations physiques.');
    animateTransition(() => setStep(3));
  };

  const handleRegister = async () => {
    setLoading(true);
    try {
      const userData = {
        firstName,
        lastName,
        email,
        gender,
        age: parseInt(age) || null,
        weight: parseFloat(weight.replace(',', '.')) || null,
        height: parseInt(heightValue) || null,
        favoriteSport: sport,
        address,
        subscription: {
          plan: selectedPlan,
          status: 'active',
          startDate: new Date().toISOString(),
        },
      };

      // Appel sécurisé au service externe
      await registerUser(userData, password);
      
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Erreur', error.message);
    } finally {
      setLoading(false);
    }
  };

  const PricingCard = ({ id, title, price, features, recommended }) => (
    <TouchableOpacity
      style={[styles.pricingCard, selectedPlan === id && styles.pricingCardActive]}
      onPress={() => setSelectedPlan(id)}
      activeOpacity={0.9}
    >
      {recommended && (
        <View style={styles.badgeContainer}>
          <Text style={styles.badgeText}>RECOMMANDÉ</Text>
        </View>
      )}
      <View style={styles.pricingHeader}>
        <View
          style={[styles.pricingIconCircle, selectedPlan === id && { backgroundColor: '#34C759' }]}
        >
          {id === 'member' ? (
            <Crown size={20} color={selectedPlan === id ? '#000' : '#FFF'} />
          ) : (
            <Zap size={20} color={selectedPlan === id ? '#000' : '#FFF'} />
          )}
        </View>
        <View>
          <Text style={styles.pricingTitle}>{title}</Text>
          <Text style={styles.pricingPrice}>{price}</Text>
        </View>
        <View style={[styles.radioCircle, selectedPlan === id && styles.radioActive]}>
          {selectedPlan === id && <View style={styles.radioDot} />}
        </View>
      </View>
      <View style={styles.separator} />
      <View style={{ gap: 8 }}>
        {features.map((feat, index) => (
          <View key={index} style={styles.featureRow}>
            <Check size={14} color="#34C759" />
            <Text style={styles.featureText}>{feat}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaProvider>
      <View style={styles.mainContainer}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <LinearGradient
          colors={['#050505', '#121212', '#1E1E1E']}
          style={StyleSheet.absoluteFillObject}
        />

        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
          >
            <View style={styles.headerContainer}>
              <View style={styles.navBar}>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() =>
                    step > 1 ? animateTransition(() => setStep(step - 1)) : router.back()
                  }
                >
                  <ArrowLeft color="#FFF" size={24} />
                </TouchableOpacity>
                <View style={styles.progressBarBg}>
                  <Animated.View
                    style={[styles.progressBarFill, { width: `${(step / 3) * 100}%` }]}
                  />
                </View>
                <View style={{ width: 40 }} />
              </View>
              <Text style={styles.bigTitle}>
                {step === 1 ? 'Création du' : step === 2 ? 'Profil' : 'Choisis ton'}
                <Text style={styles.greenText}>
                  {' '}
                  {step === 1 ? 'compte' : step === 2 ? 'physique' : 'expérience'}
                </Text>
              </Text>
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Animated.View
                style={{ opacity: fadeAnim, transform: [{ translateX: slideAnim }], gap: 16 }}
              >
                {/* STEP 1 : AUTH */}
                {step === 1 && (
                  <>
                    <View style={styles.inputContainer}>
                      <View style={styles.iconWrapper}>
                        <Mail size={20} color="rgba(255,255,255,0.4)" />
                      </View>
                      <TextInput
                        style={styles.textInput}
                        placeholder="Email"
                        placeholderTextColor="rgba(255,255,255,0.3)"
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        textContentType="none"
                        autoComplete="off"
                      />
                    </View>
                    <View style={styles.inputContainer}>
                      <View style={styles.iconWrapper}>
                        <Lock size={20} color="rgba(255,255,255,0.4)" />
                      </View>
                      <TextInput
                        style={styles.textInput}
                        placeholder="Mot de passe"
                        placeholderTextColor="rgba(255,255,255,0.3)"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPass}
                        textContentType="none" // Bloque le background jaune
                        autoComplete="off"
                        autoCorrect={false}
                        spellCheck={false}
                      />
                      <TouchableOpacity
                        onPress={() => setShowPass(!showPass)}
                        style={styles.rightIconWrapper}
                      >
                        {showPass ? (
                          <Lock size={18} color="#FFF" />
                        ) : (
                          <Lock size={18} color="gray" />
                        )}
                      </TouchableOpacity>
                    </View>
                    <View style={styles.inputContainer}>
                      <View style={styles.iconWrapper}>
                        <Check size={20} color="rgba(255,255,255,0.4)" />
                      </View>
                      <TextInput
                        style={styles.textInput}
                        placeholder="Confirmer"
                        placeholderTextColor="rgba(255,255,255,0.3)"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showPass}
                        textContentType="none" // Bloque le background jaune
                        autoComplete="off"
                        autoCorrect={false}
                        spellCheck={false}
                      />
                    </View>
                    <TouchableOpacity style={styles.mainButton} onPress={handleNextStep1}>
                      <Text style={styles.mainButtonText}>Suivant</Text>
                      <View style={styles.btnIconBg}>
                        <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                      </View>
                    </TouchableOpacity>
                  </>
                )}

                {/* STEP 2 : PROFIL */}
                {step === 2 && (
                  <>
                    <View style={styles.row}>
                      <View style={[styles.inputContainer, styles.halfInput]}>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 20 }]}
                          placeholder="Prénom"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={firstName}
                          onChangeText={setFirstName}
                        />
                      </View>
                      <View style={[styles.inputContainer, styles.halfInput]}>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 20 }]}
                          placeholder="Nom"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={lastName}
                          onChangeText={setLastName}
                        />
                      </View>
                    </View>
                    <CustomDropdown
                      label="Sexe"
                      icon={GenderIcon}
                      value={gender}
                      options={genders}
                      onSelect={setGender}
                    />
                    <View style={styles.row}>
                      <View style={[styles.inputContainer, { flex: 1 }]}>
                        <View style={styles.iconWrapper}>
                          <Scale size={18} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={styles.textInput}
                          placeholder="Poids (kg)"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={weight}
                          onChangeText={setWeight}
                          keyboardType="decimal-pad"
                        />
                      </View>
                      <View style={[styles.inputContainer, { flex: 1 }]}>
                        <View style={styles.iconWrapper}>
                          <Ruler size={18} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={styles.textInput}
                          placeholder="Taille (cm)"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={heightValue}
                          onChangeText={setHeightValue}
                          keyboardType="numeric"
                        />
                      </View>
                    </View>
                    <View style={styles.row}>
                      <View style={[styles.inputContainer, { flex: 0.4 }]}>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 20 }]}
                          placeholder="Âge"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={age}
                          onChangeText={setAge}
                          keyboardType="numeric"
                        />
                      </View>
                      <View style={[styles.inputContainer, { flex: 0.6 }]}>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 20 }]}
                          placeholder="Ville"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={address}
                          onChangeText={setAddress}
                        />
                      </View>
                    </View>
                    <CustomDropdown
                      label="Sport Favori"
                      icon={Trophy}
                      value={sport}
                      options={sports}
                      onSelect={setSport}
                    />
                    <TouchableOpacity style={styles.mainButton} onPress={handleNextStep2}>
                      <Text style={styles.mainButtonText}>Voir les offres</Text>
                      <View style={styles.btnIconBg}>
                        <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                      </View>
                    </TouchableOpacity>
                  </>
                )}

                {/* STEP 3 : PRICING */}
                {step === 3 && (
                  <>
                    <PricingCard
                      id="free"
                      title="Gratuit"
                      price="0€ /mois"
                      features={[
                        'Découverte des salles',
                        'Accès au Feed Social',
                        'Profil & Statistiques de base',
                      ]}
                    />
                    <PricingCard
                      id="member"
                      title="Sport Spot Membership"
                      price="19€ /mois"
                      recommended={true}
                      features={[
                        'Accès réseau salles partenaires',
                        "Jusqu'à 4 séances incluses/mois",
                        'Tracking performance avancé',
                        'Badge Membre vérifié',
                      ]}
                    />

                    <View style={styles.legalTextContainer}>
                      <Text style={styles.legalText}>
                        En continuant, vous acceptez les{' '}
                        <Text style={{ color: '#34C759' }}>CGU</Text>.
                        {selectedPlan === 'member'
                          ? " L'abonnement Membership est sans engagement."
                          : " L'offre gratuite est limitée."}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.mainButton}
                      onPress={handleRegister}
                      disabled={loading}
                    >
                      {loading ? (
                        <ActivityIndicator color="#000" />
                      ) : (
                        <>
                          <Text style={styles.mainButtonText}>
                            {selectedPlan === 'member'
                              ? "Payer et S'inscrire"
                              : "Valider l'inscription"}
                          </Text>
                          <View style={styles.btnIconBg}>
                            <Check color="#FFF" size={16} strokeWidth={3} />
                          </View>
                        </>
                      )}
                    </TouchableOpacity>
                  </>
                )}
              </Animated.View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  headerContainer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 20 },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 20,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', backgroundColor: '#34C759', borderRadius: 2 },
  bigTitle: { fontSize: 32, fontWeight: '800', color: '#FFF' },
  greenText: { color: '#34C759' },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 50 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    height: 58,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  iconWrapper: {
    width: 50,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.05)',
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: '#FFF',
    fontSize: 16,
    paddingHorizontal: 15,
    fontWeight: '500',
  },
  rightIconWrapper: { width: 50, height: '100%', justifyContent: 'center', alignItems: 'center' },
  textInputWrapper: { flex: 1, justifyContent: 'center', paddingHorizontal: 15 },
  dropdownText: { fontSize: 16, color: 'rgba(255,255,255,0.3)', fontWeight: '500' },
  textActive: { color: '#FFF' },
  textGreen: { color: '#34C759', fontWeight: '700' },
  row: { flexDirection: 'row', width: '100%', gap: 12 },
  halfInput: { flex: 1 },
  mainButton: {
    backgroundColor: '#34C759',
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 25,
  },
  mainButtonText: { color: '#000', fontSize: 18, fontWeight: '700' },
  btnIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingBottom: 40,
    maxHeight: height * 0.7,
  },
  modalHeader: { alignItems: 'center', paddingVertical: 15 },
  modalIndicator: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    marginBottom: 15,
  },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 24,
  },
  modalItemText: { color: 'rgba(255,255,255,0.6)', fontSize: 16, fontWeight: '500' },

  // Pricing Styles
  pricingCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 15,
  },
  pricingCardActive: { borderColor: '#34C759', backgroundColor: 'rgba(52, 199, 89, 0.05)' },
  pricingHeader: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 15 },
  pricingIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pricingTitle: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  pricingPrice: { color: '#34C759', fontSize: 14, fontWeight: '600' },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    marginLeft: 'auto',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioActive: { borderColor: '#34C759' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#34C759' },
  separator: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginBottom: 15 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  badgeContainer: {
    position: 'absolute',
    top: -10,
    right: 20,
    backgroundColor: '#34C759',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: { color: '#000', fontSize: 10, fontWeight: '800' },
  legalTextContainer: { paddingHorizontal: 10, marginTop: 5 },
  legalText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, textAlign: 'center', lineHeight: 16 },
});