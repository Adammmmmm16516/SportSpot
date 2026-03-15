/* ========================= app/(tabs)/gyms.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Dumbbell, Star, MapPin, ChevronRight, Trash2, MessageSquare, 
  Ticket, Edit3, X, Send
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  StatusBar, StyleSheet, Text, View, FlatList, TouchableOpacity,
  ActivityIndicator, Platform, UIManager, Alert, Image, Modal, 
  TextInput, Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from '../../src/config/firebase';
import { collection, onSnapshot, doc, query, orderBy, limit } from 'firebase/firestore';

// IMPORTS GLOBAUX
import { theme } from '../../src/theme/theme';
import { leaveGym, submitGymReview } from '../../src/services/userGymsService';

const { width } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- MODALE AVIS ---
const ReviewModal = ({ visible, onClose, gymId, gymName }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!comment.trim()) return Alert.alert('Oups', "Merci d'écrire un petit commentaire.");
    setLoading(true);
    try {
      await submitGymReview(gymId, rating, comment);
      Alert.alert('Merci !', 'Votre avis a été publié.');
      setComment('');
      setRating(5);
      onClose();
    } catch (e) {
      Alert.alert('Erreur', "Impossible d'envoyer l'avis.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Noter {gymName}</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={22} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.starsContainer}>
            {Array.from({ length: 5 }).map((_, i) => (
              <TouchableOpacity key={i + 1} onPress={() => setRating(i + 1)}>
                <Star
                  size={32}
                  color={i + 1 <= rating ? theme.colors.yellow : theme.colors.border}
                  fill={i + 1 <= rating ? theme.colors.yellow : 'transparent'}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={styles.commentInput}
            placeholder="Partagez votre expérience..."
            placeholderTextColor={theme.colors.textDim}
            multiline
            value={comment}
            onChangeText={setComment}
          />
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color={theme.colors.background} />
            ) : (
              <>
                <Send size={18} color={theme.colors.background} />
                <Text style={styles.submitBtnText}>Publier l'avis</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// --- COMPOSANT CARTE SALLE ---
const MembershipCard = ({ membership }) => {
  const router = useRouter();
  const [gymData, setGymData] = useState(null);
  const [loadingGym, setLoadingGym] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // 1. Infos Salle (Realtime)
  useEffect(() => {
    if (!membership.gymId) return;
    const unsub = onSnapshot(doc(db, 'gyms', membership.gymId), (docSnap) => {
      if (docSnap.exists()) setGymData(docSnap.data());
      setLoadingGym(false);
    });
    return () => unsub();
  }, [membership.gymId]);

  // 2. Écoute Messages Non Lus
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !membership.gymId) return;
    const chatId = `${membership.gymId}_${user.uid}`;

    const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(50));
    const unsubMsg = onSnapshot(q, (snapshot) => {
      const count = snapshot.docs.filter((d) => d.data().senderId !== user.uid && d.data().read !== true).length;
      setUnreadCount(count);
    });
    return () => unsubMsg();
  }, [membership.gymId]);

  const openChat = () => {
    const user = auth.currentUser;
    if (!user) return;
    const chatId = `${membership.gymId}_${user.uid}`;
    router.push({
      pathname: `/chat/${chatId}`,
      params: { userName: gymData?.gymName || 'Ma Salle' },
    });
  };

  const handleLeaveGym = () => {
    Alert.alert('Confirmer', 'Voulez-vous vraiment quitter cette salle ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        style: 'destructive',
        onPress: async () => {
          try {
            await leaveGym(membership.gymId);
          } catch (e) {
            Alert.alert('Erreur', 'Action impossible.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.widgetWrapper}>
      <TouchableOpacity
        style={styles.mainCard}
        activeOpacity={0.9}
        onPress={() => router.push(`/gym-details/${membership.gymId}`)}
      >
        {/* CORRECTION DU DÉGRADÉ ICI 👇 */}
        <LinearGradient colors={['#2C2C2E', '#1C1C1E']} style={StyleSheet.absoluteFillObject} />
        
        <View style={styles.gymLogoPlaceholder}>
          {gymData?.logoUrl ? (
            <Image source={{ uri: gymData.logoUrl }} style={{ width: '100%', height: '100%', borderRadius: 12 }} />
          ) : (
            <Dumbbell size={28} color={theme.colors.textLight} />
          )}
        </View>
        <View style={styles.cardCenterContent}>
          <View style={styles.badgesRow}>
            <View style={styles.ratingBadge}>
              <Star size={10} color={theme.colors.background} fill={theme.colors.background} />
              <Text style={styles.ratingText}>{gymData?.rating || '5.0'}</Text>
            </View>
            <View style={[styles.statusBadge, membership.status === 'active' ? styles.statusActive : styles.statusPending]}>
              <Text style={styles.statusBadgeText}>
                {membership.status === 'active' ? 'MEMBRE' : 'EN ATTENTE'}
              </Text>
            </View>
          </View>
          <View style={styles.textContent}>
            <Text style={styles.gymName} numberOfLines={1}>
              {gymData?.gymName || 'Chargement...'}
            </Text>
            <View style={styles.infoRow}>
              <MapPin size={12} color={theme.colors.primary} />
              <Text style={styles.infoText} numberOfLines={1}>
                {gymData?.address || 'Adresse non disponible'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ticket size={12} color={theme.colors.primary} />
              <Text style={styles.offerText} numberOfLines={1}>
                {membership.offerName || 'Accès Standard'}
              </Text>
            </View>
          </View>
        </View>

        {membership.status === 'active' && (
          <TouchableOpacity style={styles.msgBtnCircle} onPress={openChat}>
            <MessageSquare size={20} color={theme.colors.primary} />
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
        <ChevronRight size={24} color={theme.colors.textLight} />
      </TouchableOpacity>

      <View style={styles.footerRow}>
        {membership.status === 'active' && (
          <TouchableOpacity style={[styles.footerBtn, styles.borderRight]} onPress={() => setShowReviewModal(true)}>
            <Edit3 size={14} color={theme.colors.text} />
            <Text style={styles.footerTextNeutral}>Noter le club</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.footerBtn} onPress={handleLeaveGym}>
          <Trash2 size={14} color={theme.colors.danger} />
          <Text style={styles.footerTextDestructive}>
            {membership.status === 'active' ? 'Quitter' : 'Annuler'}
          </Text>
        </TouchableOpacity>
      </View>
      <ReviewModal visible={showReviewModal} onClose={() => setShowReviewModal(false)} gymId={membership.gymId} gymName={gymData?.gymName} />
    </View>
  );
};

// --- ECRAN PRINCIPAL ---
export default function GymsScreen() {
  const router = useRouter();
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'memberships'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setMemberships(list.sort((a, b) => (a.status === 'active' ? -1 : 1)));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      {/* CORRECTION DU DÉGRADÉ DE FOND ICI 👇 */}
      <LinearGradient colors={['#050505', '#121212', '#1E1E1E']} style={StyleSheet.absoluteFillObject} />
      
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Mes Salles</Text>
          <Text style={styles.headerSubtitle}>Gérez vos adhésions</Text>
        </View>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 50 }} />
        ) : (
          <FlatList
            data={memberships}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <MembershipCard membership={item} />}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Dumbbell size={40} color={theme.colors.textLight} />
                <Text style={styles.emptyText}>Aucune salle liée.</Text>
                <TouchableOpacity style={styles.discoverBtn} onPress={() => router.push('/(tabs)/discover')}>
                  <Text style={styles.discoverBtnText}>Trouver un club</Text>
                </TouchableOpacity>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  headerTitle: { fontSize: 34, fontWeight: '800', color: theme.colors.text },
  headerSubtitle: { fontSize: 16, color: theme.colors.textDim, marginTop: 4 },
  listContent: { padding: 20, gap: 20, paddingBottom: 100 },

  widgetWrapper: { backgroundColor: theme.colors.card, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.border },
  mainCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, minHeight: 110 },
  gymLogoPlaceholder: { width: 70, height: 70, borderRadius: 12, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, marginRight: 16 },
  cardCenterContent: { flex: 1, gap: 6, justifyContent: 'center', marginRight: 8 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.text, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, gap: 4 },
  ratingText: { fontSize: 10, fontWeight: '800', color: theme.colors.background },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusActive: { backgroundColor: theme.colors.primaryTransparent },
  statusPending: { backgroundColor: theme.colors.warningTransparent },
  statusBadgeText: { fontSize: 9, fontWeight: '900', color: theme.colors.text },
  textContent: { gap: 4 },
  gymName: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  infoText: { color: theme.colors.textDim, fontSize: 12 },
  offerText: { color: theme.colors.primary, fontSize: 12, fontWeight: '600' },

  msgBtnCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center', marginRight: 10, position: 'relative', zIndex: 10 },
  unreadBadge: { position: 'absolute', top: -2, right: -2, backgroundColor: theme.colors.danger, minWidth: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.card, zIndex: 20 },
  unreadText: { color: theme.colors.text, fontSize: 9, fontWeight: '800', paddingHorizontal: 2 },

  footerRow: { flexDirection: 'row', backgroundColor: theme.colors.card, borderTopWidth: 1, borderTopColor: theme.colors.border },
  footerBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, gap: 8 },
  borderRight: { borderRightWidth: 1, borderRightColor: theme.colors.border },
  footerTextNeutral: { color: theme.colors.text, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  footerTextDestructive: { color: theme.colors.danger, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },

  emptyContainer: { alignItems: 'center', marginTop: 100 },
  emptyText: { color: theme.colors.textLight, fontSize: 16, marginTop: 16 },
  discoverBtn: { marginTop: 24, backgroundColor: theme.colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  discoverBtnText: { color: theme.colors.background, fontWeight: '700' },

  modalOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: width * 0.85, backgroundColor: theme.colors.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: theme.colors.border },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  starsContainer: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 20 },
  commentInput: { backgroundColor: theme.colors.border, borderRadius: 16, padding: 16, color: theme.colors.text, height: 100, textAlignVertical: 'top', marginBottom: 20 },
  submitBtn: { flexDirection: 'row', backgroundColor: theme.colors.primary, paddingVertical: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },
});