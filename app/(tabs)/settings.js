/* ========================= app/(tabs)/settings.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  User,
  Bell,
  Shield,
  LogOut,
  ChevronRight,
  CircleHelp,
  FileText,
  CreditCard,
  Mail,
  Check,
  X,
  Scale,
  Ruler,
  ChevronDown,
  Phone,
  Camera,
  Crown,
  Zap,
  Star,
  Trash2,
  Lock,
  EyeOff,
  ActivitySquare,
} from 'lucide-react-native';
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  FlatList,
  Dimensions,
  Image,
  Switch,
} from 'react-native';
import { auth, db, storage } from '../../src/config/firebase';
import { signOut, deleteUser, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';

// IMPORT THEME
import { theme } from '../../src/theme/theme';

const { height } = Dimensions.get('window');

// --- COMPOSANTS UTILITAIRES ---

const GenderDropdown = ({ value, onSelect }) => {
  const [visible, setVisible] = useState(false);
  const options = ['Homme', 'Femme', 'Non-binaire', 'Autre', 'Préfère ne pas dire'];

  return (
    <View>
      <TouchableOpacity
        style={styles.modalInputRow}
        activeOpacity={0.8}
        onPress={() => setVisible(true)}
      >
        <Text style={[styles.dropdownText, !value && { color: theme.colors.textDim }]}>
          {value || 'Sélectionner votre sexe'}
        </Text>
        <ChevronDown size={18} color={theme.colors.textDim} />
      </TouchableOpacity>
      <Modal transparent visible={visible} animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          onPress={() => setVisible(false)}
          activeOpacity={1}
        >
          <View style={styles.dropdownModalContent}>
            <View style={styles.modalIndicator} />
            <Text style={styles.modalSubtitle}>Sexe / Identité</Text>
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
                  <Text
                    style={[
                      styles.modalItemText,
                      item === value && { color: theme.colors.primary, fontWeight: '700' },
                    ]}
                  >
                    {item}
                  </Text>
                  {item === value && <Check size={18} color={theme.colors.primary} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// COMPOSANT ITEM (Adapté pour recevoir un Switch ou un Chevron)
const SettingItem = ({
  icon: Icon,
  label,
  subLabel,
  color = theme.colors.text,
  isDestructive = false,
  onPress,
  RightComponent,
}) => (
  <TouchableOpacity 
    style={styles.itemContainer} 
    activeOpacity={onPress ? 0.7 : 1} 
    onPress={onPress}
  >
    <View
      style={[
        styles.iconBox,
        { backgroundColor: isDestructive ? 'rgba(255, 69, 58, 0.1)' : theme.colors.border },
      ]}
    >
      <Icon size={20} color={isDestructive ? theme.colors.danger : color} />
    </View>
    <View style={{ flex: 1, paddingRight: RightComponent ? 10 : 0 }}>
      <Text style={[styles.itemLabel, isDestructive && styles.destructiveLabel]}>{label}</Text>
      {subLabel && <Text style={styles.itemSubLabel}>{subLabel}</Text>}
    </View>
    {RightComponent ? (
      <RightComponent />
    ) : (
      !isDestructive && <ChevronRight size={18} color={theme.colors.textDim} />
    )}
  </TouchableOpacity>
);

// --- MODALE ABONNEMENT USER (B2C) ---
const UserSubscriptionModal = ({ visible, onClose, currentPlan }) => {
  const [selected, setSelected] = useState(currentPlan || 'free');
  const [loading, setLoading] = useState(false);

  const updatePlan = async () => {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        'subscription.plan': selected,
        'subscription.updatedAt': new Date().toISOString(),
      });
      Alert.alert('Félicitations', 'Votre formule a été mise à jour.');
      onClose();
    } catch (e) {
      Alert.alert('Erreur', "Impossible de modifier l'abonnement.");
    } finally {
      setLoading(false);
    }
  };

  const PlanCard = ({ id, title, price, features, icon: Icon, color }) => (
    <TouchableOpacity
      style={[
        styles.planCard,
        selected === id && { borderColor: color, backgroundColor: `${color}10` },
      ]}
      onPress={() => setSelected(id)}
      activeOpacity={0.9}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
        }}
      >
        <View style={[styles.planIcon, { backgroundColor: `${color}20` }]}>
          <Icon size={20} color={color} />
        </View>
        <View style={[styles.radioCircle, selected === id && { borderColor: color }]}>
          {selected === id && <View style={[styles.radioDot, { backgroundColor: color }]} />}
        </View>
      </View>
      <Text style={styles.planTitle}>{title}</Text>
      <Text style={[styles.planPrice, { color: color }]}>{price}</Text>
      <View style={styles.separator} />
      <View style={{ gap: 6 }}>
        {features.map((f, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Check size={12} color={color} />
            <Text style={styles.planFeature}>{f}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.dropdownModalContent, { height: '75%', maxHeight: '80%' }]}>
          <View style={styles.modalIndicator} />
          <Text style={styles.modalTitle}>Votre Formule</Text>

          <ScrollView contentContainerStyle={{ padding: 24, gap: 15 }}>
            <PlanCard
              id="free"
              title="Standard"
              price="Gratuit"
              icon={User}
              color={theme.colors.text}
              features={['Accès au feed social', 'Recherche de salles', 'Profil public']}
            />
            <PlanCard
              id="member"
              title="Membership"
              price="19€ /mois"
              icon={Crown}
              color={theme.colors.primary}
              features={[
                'Accès réseau partenaires',
                '4 Séances incluses/mois',
                'Badge Membre',
                'Stats avancées',
              ]}
            />
          </ScrollView>

          <View style={{ padding: 24, paddingTop: 0 }}>
            <TouchableOpacity style={styles.saveBtn} onPress={updatePlan} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={theme.colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>Confirmer le changement</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// --- ECRAN PRINCIPAL ---
export default function SettingsScreen() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modales
  const [editModal, setEditModal] = useState(false);
  const [subModal, setSubModal] = useState(false);
  const [securityModal, setSecurityModal] = useState(false);

  // États de chargement
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // État du profil
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    gender: '',
    weight: '',
    height: '',
    address: '',
    phone: '',
  });

  // État de confidentialité
  const [privacySettings, setPrivacySettings] = useState({
    isPrivate: false,
    shareHealthData: true,
  });

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        const docRef = doc(db, 'users', currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setUserData({ ...data, email: currentUser.email });
          setForm({
            firstName: data.firstName || '',
            lastName: data.lastName || '',
            gender: data.gender || '',
            weight: data.weight?.toString() || '',
            height: data.height?.toString() || '',
            address: data.address || '',
            phone: data.phone || '',
          });
          setPrivacySettings({
            isPrivate: data.isPrivate || false,
            shareHealthData: data.shareHealthData !== false, // Vrai par défaut
          });
        }
      }
    } catch (error) {
      console.log('Erreur profil:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) {
      uploadImage(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri) => {
    const user = auth.currentUser;
    if (!user) return;
    setUploading(true);
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const storageRef = ref(storage, `users/${user.uid}/profile.jpg`);

      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);

      await updateDoc(doc(db, 'users', user.uid), { photoURL: downloadURL });

      setUserData((prev) => ({ ...prev, photoURL: downloadURL }));
      Alert.alert('Succès', 'Photo de profil mise à jour !');
    } catch (error) {
      Alert.alert('Erreur', "Impossible d'uploader l'image.");
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!auth.currentUser) return;
    setSaving(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        firstName: form.firstName,
        lastName: form.lastName,
        gender: form.gender,
        weight: parseFloat(form.weight?.replace(',', '.')) || null,
        height: parseInt(form.height) || null,
        address: form.address,
        phone: form.phone,
      });
      await fetchUserData();
      setEditModal(false);
      Alert.alert('Succès', 'Profil mis à jour !');
    } catch (error) {
      Alert.alert('Erreur', 'Sauvegarde échouée.');
    } finally {
      setSaving(false);
    }
  };

  // SYNCHRONISATION FIREBASE INSTANTANÉE (Optimistic UI)
  const togglePrivacySetting = async (key, value) => {
    setPrivacySettings((prev) => ({ ...prev, [key]: value }));
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        [key]: value,
      });
    } catch (e) {
      console.log('Erreur update privacy:', e);
      Alert.alert('Erreur de connexion', 'Impossible de sauvegarder votre préférence.');
      setPrivacySettings((prev) => ({ ...prev, [key]: !value }));
    }
  };

  const handlePasswordReset = async () => {
    const email = userData?.email || auth.currentUser?.email;
    if (!email) return;
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert(
        'Email envoyé ✉️',
        'Un lien sécurisé pour réinitialiser votre mot de passe a été envoyé à votre adresse.'
      );
    } catch (error) {
      Alert.alert('Erreur', "Impossible d'envoyer l'e-mail de réinitialisation.");
    }
  };

  const handleLogoutPress = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut(auth);
            router.replace('/');
          } catch (error) {
            Alert.alert('Erreur', 'Impossible de se déconnecter.');
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Suppression du compte',
      'Êtes-vous sûr de vouloir supprimer définitivement votre compte ? Cette action est irréversible et toutes vos données seront perdues.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (user) {
                await deleteDoc(doc(db, 'users', user.uid));
                await deleteUser(user);
                router.replace('/');
              }
            } catch (error) {
              console.log('Erreur suppression:', error);
              if (error.code === 'auth/requires-recent-login') {
                Alert.alert(
                  'Sécurité',
                  'Veuillez vous déconnecter et vous reconnecter avant de supprimer votre compte par mesure de sécurité.'
                );
              } else {
                Alert.alert('Erreur', 'Impossible de supprimer le compte. Veuillez réessayer plus tard.');
              }
            }
          },
        },
      ]
    );
  };

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </View>
    );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={theme.colors.backgroundGradient}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Paramètres</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.profileCard}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={handlePickImage}
              activeOpacity={0.8}
            >
              <View style={styles.avatar}>
                {userData?.photoURL ? (
                  <Image source={{ uri: userData.photoURL }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>
                    {userData?.firstName?.[0]?.toUpperCase() || 'U'}
                  </Text>
                )}
                {uploading && (
                  <View style={styles.avatarOverlay}>
                    <ActivityIndicator color={theme.colors.background} />
                  </View>
                )}
              </View>
              <View style={styles.cameraBadge}>
                <Camera size={12} color={theme.colors.background} />
              </View>
            </TouchableOpacity>

            <View style={styles.profileInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.userName}>
                  {userData?.firstName} {userData?.lastName}
                </Text>
                {userData?.subscription?.plan === 'member' && (
                  <Crown size={16} color={theme.colors.yellow} fill={theme.colors.yellow} />
                )}
              </View>

              <View style={styles.contactContainer}>
                <View style={styles.contactItem}>
                  <Mail size={14} color={theme.colors.textDim} />
                  <Text style={styles.contactText} numberOfLines={1}>
                    {userData?.email || 'Email introuvable'}
                  </Text>
                </View>
                {userData?.phone ? (
                  <View style={styles.contactItem}>
                    <Phone size={14} color={theme.colors.textDim} />
                    <Text style={styles.contactText}>{userData.phone}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricPill}>
                  <Text style={styles.metricText}>{userData?.weight || '--'} kg</Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricText}>{userData?.height || '--'} cm</Text>
                </View>
              </View>
            </View>
          </View>

          <Text style={styles.sectionHeader}>Compte</Text>
          <View style={styles.sectionBlock}>
            <SettingItem
              icon={User}
              label="Informations personnelles"
              color={theme.colors.primary}
              onPress={() => setEditModal(true)}
            />
            <SettingItem
              icon={Crown}
              label="Mon Abonnement"
              subLabel={
                userData?.subscription?.plan === 'member' ? 'Membre Actif' : 'Formule Gratuite'
              }
              color={theme.colors.yellow}
              onPress={() => setSubModal(true)}
            />
            <SettingItem icon={Bell} label="Notifications" />
            <SettingItem
              icon={Shield}
              label="Sécurité & Confidentialité"
              color={theme.colors.warning}
              onPress={() => setSecurityModal(true)}
            />
          </View>

          <Text style={styles.sectionHeader}>Support & Légal</Text>
          <View style={styles.sectionBlock}>
            <SettingItem 
             icon={CircleHelp} 
            label="Centre d'aide" 
            subLabel="FAQ et Assistance" 
            onPress={() => router.push('/legal/faq')}
            />
            <SettingItem
              icon={FileText}
              label="Conditions Générales"
              subLabel="Règles d'utilisation"
              onPress={() => router.push('/legal/cgu')}
            />
            <SettingItem icon={Mail} label="Nous contacter" />
          </View>

          <Text style={styles.sectionHeader}>Connexion & Accès</Text>
          <View style={styles.sectionBlock}>
            <SettingItem
              icon={LogOut}
              label="Se déconnecter"
              isDestructive={false}
              color={theme.colors.textDim}
              onPress={handleLogoutPress}
            />
            <SettingItem
              icon={Trash2}
              label="Supprimer mon compte"
              isDestructive={true}
              onPress={handleDeleteAccount}
            />
          </View>
          
          <Text style={styles.versionText}>SportSpot v1.0.0 (User)</Text>
          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>

      {/* MODAL EDITION PROFIL (Design Premium & Plein écran) */}
      <Modal visible={editModal} animationType="slide" transparent={false}>
        <View style={styles.fullScreenModal}>
          <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView style={styles.safe}>
            <View style={styles.modalHeaderEdit}>
              <TouchableOpacity onPress={() => setEditModal(false)} style={styles.iconBtn}>
                <X color={theme.colors.text} size={20} />
              </TouchableOpacity>
              <Text style={styles.modalTitleEdit}>Informations</Text>
              <TouchableOpacity onPress={handleUpdateProfile} disabled={saving} style={styles.iconBtn}>
                {saving ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <Check color={theme.colors.primary} size={20} />
                )}
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 24 }} keyboardShouldPersistTaps="handled">
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Prénom</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={form.firstName}
                    onChangeText={(t) => setForm({ ...form, firstName: t })}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <Text style={styles.inputLabel}>Nom</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={form.lastName}
                    onChangeText={(t) => setForm({ ...form, lastName: t })}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Numéro de téléphone</Text>
              <View style={styles.inputWithIcon}>
                <Phone size={16} color={theme.colors.primary} style={{ marginLeft: 12 }} />
                <TextInput
                  style={[styles.modalInput, { borderWidth: 0, flex: 1 }]}
                  value={form.phone}
                  onChangeText={(t) => setForm({ ...form, phone: t })}
                  keyboardType="phone-pad"
                  placeholder="06..."
                  placeholderTextColor={theme.colors.textDim}
                />
              </View>

              <Text style={styles.inputLabel}>Sexe / Identité</Text>
              <GenderDropdown
                value={form.gender}
                onSelect={(val) => setForm({ ...form, gender: val })}
              />

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Poids (kg)</Text>
                  <View style={styles.inputWithIcon}>
                    <Scale size={16} color={theme.colors.primary} style={{ marginLeft: 12 }} />
                    <TextInput
                      style={[styles.modalInput, { borderWidth: 0, flex: 1 }]}
                      value={form.weight}
                      onChangeText={(t) => setForm({ ...form, weight: t })}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <Text style={styles.inputLabel}>Taille (cm)</Text>
                  <View style={styles.inputWithIcon}>
                    <Ruler size={16} color={theme.colors.primary} style={{ marginLeft: 12 }} />
                    <TextInput
                      style={[styles.modalInput, { borderWidth: 0, flex: 1 }]}
                      value={form.height}
                      onChangeText={(t) => setForm({ ...form, height: t })}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
              </View>

              <Text style={styles.inputLabel}>Ville</Text>
              <TextInput
                style={styles.modalInput}
                value={form.address}
                onChangeText={(t) => setForm({ ...form, address: t })}
              />
              <View style={{ height: 100 }} />
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      {/* 🔥 MODAL SECURITE & CONFIDENTIALITE (Design Premium & Plein écran) */}
      <Modal visible={securityModal} animationType="slide" transparent={false}>
        <View style={styles.fullScreenModal}>
          <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView style={styles.safe}>
            <View style={styles.modalHeaderEdit}>
              <TouchableOpacity onPress={() => setSecurityModal(false)} style={styles.iconBtn}>
                <X color={theme.colors.text} size={20} />
              </TouchableOpacity>
              <Text style={styles.modalTitleEdit}>Sécurité & Confidentialité</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={{ padding: 24, gap: 24 }}>
              
              <View>
                <Text style={styles.sectionHeader}>Accès au compte</Text>
                <View style={styles.sectionBlock}>
                  <SettingItem
                    icon={Lock}
                    label="Réinitialiser le mot de passe"
                    subLabel="Recevoir un e-mail sécurisé"
                    onPress={handlePasswordReset}
                  />
                </View>
              </View>

              <View>
                <Text style={styles.sectionHeader}>Visibilité & Données</Text>
                <View style={styles.sectionBlock}>
                  <SettingItem
                    icon={EyeOff}
                    label="Profil Privé"
                    subLabel="Masquer mon profil aux autres membres"
                    color={theme.colors.primary}
                    RightComponent={() => (
                      <Switch
                        value={privacySettings.isPrivate}
                        onValueChange={(val) => togglePrivacySetting('isPrivate', val)}
                        trackColor={{ false: theme.colors.border, true: theme.colors.primaryTransparent }}
                        thumbColor={privacySettings.isPrivate ? theme.colors.primary : '#f4f3f4'}
                      />
                    )}
                  />
                  <SettingItem
                    icon={ActivitySquare}
                    label="Données de santé"
                    subLabel="Autoriser les coachs à voir mon poids/taille"
                    color={theme.colors.info}
                    RightComponent={() => (
                      <Switch
                        value={privacySettings.shareHealthData}
                        onValueChange={(val) => togglePrivacySetting('shareHealthData', val)}
                        trackColor={{ false: theme.colors.border, true: theme.colors.info + '40' }}
                        thumbColor={privacySettings.shareHealthData ? theme.colors.info : '#f4f3f4'}
                      />
                    )}
                  />
                </View>
              </View>
              
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      {/* MODAL ABONNEMENT */}
      <UserSubscriptionModal
        visible={subModal}
        onClose={() => setSubModal(false)}
        currentPlan={userData?.subscription?.plan}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  center: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  headerTitle: { fontSize: 32, fontWeight: '800', color: theme.colors.text },
  scrollContent: { paddingHorizontal: 24, paddingTop: 20 },
  
  fullScreenModal: { flex: 1, backgroundColor: theme.colors.background },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 32,
  },
  avatarWrapper: { position: 'relative' },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primaryTransparent,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.primary,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: theme.colors.primary, fontSize: 28, fontWeight: '800' },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: theme.colors.primary,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.colors.card,
  },
  profileInfo: { marginLeft: 18, flex: 1 },
  userName: { color: theme.colors.text, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  contactContainer: { marginBottom: 12, gap: 4 },
  contactItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactText: { color: theme.colors.textDim, fontSize: 13, fontWeight: '500' },
  metricsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: theme.colors.border,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  metricText: { color: theme.colors.textDim, fontWeight: '700', fontSize: 11 },
  
  sectionHeader: {
    color: theme.colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 12,
    marginLeft: 4,
  },
  sectionBlock: {
    backgroundColor: theme.colors.card,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  itemLabel: { color: theme.colors.text, fontSize: 16, fontWeight: '500' },
  itemSubLabel: { color: theme.colors.textDim, fontSize: 12, marginTop: 2 },
  destructiveLabel: { color: theme.colors.danger, fontWeight: '600' },
  
  modalBg: { flex: 1, backgroundColor: theme.colors.background },
  
  modalHeaderEdit: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitleEdit: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputLabel: {
    color: theme.colors.textDim,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
    marginTop: 18,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  modalInput: {
    backgroundColor: theme.colors.card,
    height: 56,
    borderRadius: 16,
    color: theme.colors.text,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modalInputRow: {
    backgroundColor: theme.colors.card,
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 5,
  },
  dropdownText: { color: theme.colors.text, fontSize: 16, fontWeight: '500' },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  row: { flexDirection: 'row' },
  versionText: { textAlign: 'center', color: theme.colors.textLight, fontSize: 12, marginTop: 10 },
  
  modalOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' },
  dropdownModalContent: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingBottom: 40,
    maxHeight: height * 0.8,
  },
  modalIndicator: {
    width: 40,
    height: 4,
    backgroundColor: theme.colors.textLight,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 10,
  },
  modalSubtitle: {
    color: theme.colors.textDim,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalItemText: { color: theme.colors.text, fontSize: 16, fontWeight: '500' },

  // PLANS CARDS
  planCard: {
    backgroundColor: theme.colors.border,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  planPrice: { fontSize: 16, fontWeight: '600' },
  separator: { height: 1, backgroundColor: theme.colors.border, marginVertical: 12 },
  planFeature: { color: theme.colors.textDim, fontSize: 13 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  saveBtn: {
    backgroundColor: theme.colors.text,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: theme.colors.background, fontWeight: '900', fontSize: 16 },
});