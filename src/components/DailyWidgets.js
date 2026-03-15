/* ========================= src/components/DailyWidgets.js ========================= */
import React, { useState, useEffect } from 'react';
import {
  Animated,
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
  Alert,
  TextInput,
  Image,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {
  Check,
  ChevronDown,
  ChevronUp,
  UserCheck,
  UserX,
  Trophy,
  Clock,
  User,
  Star,
  Send,
  Award,
  AlertCircle,
} from 'lucide-react-native';
import { db, auth } from '../config/firebase';
import {
  doc,
  setDoc,
  onSnapshot,
  getDoc,
  collection,
  addDoc,
  query,
  orderBy,
  serverTimestamp,
  where,
  updateDoc,
} from 'firebase/firestore';

// IMPORT NOTIF & THEME
import { notifyGym } from '../utils/notificationHelper';
import { theme } from '../theme/theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- UTILITAIRES ---
const getTimeAgo = (timestamp) => {
  if (!timestamp) return "À l'instant";
  const now = new Date();
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const diff = (now - date) / 1000;
  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} j`;
};

const getDateKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
};

const generateSessionId = (gymId, dayName, time, activity) => {
  const cleanStr = (str) => (str || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return `${cleanStr(gymId)}_${cleanStr(dayName)}_${cleanStr(time)}_${cleanStr(activity)}`;
};

// --- SOUS-COMPOSANT : WIDGET UNIQUE ---
const SingleEventWidget = ({ event, dark, expandedId, onToggle }) => {
  const [attendance, setAttendance] = useState({
    isPresent: false,
    status: null,
    checkInTime: null,
  });
  const [activeTab, setActiveTab] = useState('details');

  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [myRating, setMyRating] = useState(5);
  const [myReviewText, setMyReviewText] = useState('');
  const [sendingReview, setSendingReview] = useState(false);

  const isExpanded = expandedId === event.id;
  const isBooking = event.type === 'booking';
  const isCoaching = event.type === 'coaching';
  const gymId = event.gymId || (event.id && event.id.includes('_') ? event.id.split('_')[0] : null);

  const daysMap = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const todayName = daysMap[new Date().getDay()];
  const syncSessionId = isCoaching
    ? event.realId
    : gymId
      ? generateSessionId(gymId, todayName, event.time, event.title)
      : null;

  // ECOUTEUR DE PRÉSENCE
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || isBooking || !gymId) return;

    let unsub;

    if (isCoaching) {
      if (!event.memberDocId) return;
      const coachingDocRef = doc(
        db,
        'gyms',
        gymId,
        'members',
        event.memberDocId,
        'coaching_sessions',
        event.realId
      );
      unsub = onSnapshot(coachingDocRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setAttendance({
            isPresent: data.status === 'confirmed' || data.status === 'completed',
            status: data.status,
            checkInTime: null,
          });
        }
      });
    } else {
      const dateKey = getDateKey();
      const safeTime = (event.time || '0000').replace(/[^a-zA-Z0-9]/g, '');
      const docId = `${dateKey}_${safeTime}_${user.uid}`;

      const attendanceRef = doc(db, 'gyms', gymId, 'attendances', docId);

      unsub = onSnapshot(attendanceRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setAttendance({
            isPresent: data.status === 'present',
            status: data.status,
            checkInTime: data.checkInTime,
          });
        } else {
          setAttendance({ isPresent: false, status: null, checkInTime: null });
        }
      });
    }
    return () => unsub && unsub();
  }, [event.time, gymId, isCoaching, event.realId, event.memberDocId]);

  // ECOUTEUR D'AVIS
  useEffect(() => {
    if (!isExpanded || activeTab !== 'reviews' || !gymId || !syncSessionId) return;

    setLoadingReviews(true);
    const q = query(
      collection(db, 'gyms', gymId, 'sessionReviews'),
      where('sessionId', '==', syncSessionId),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setReviews(list);
        setLoadingReviews(false);
      },
      (error) => {
        setLoadingReviews(false);
      }
    );
    return () => unsub();
  }, [isExpanded, activeTab, gymId, syncSessionId]);

  // ACTION : MARQUER SA PRÉSENCE
  const handleMarkPresence = async (isPresent) => {
    const user = auth.currentUser;
    if (!user || !gymId) return;

    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userName = userDoc.exists()
        ? `${userDoc.data().firstName} ${userDoc.data().lastName}`
        : 'Membre';
      const now = new Date();

      if (isCoaching) {
        if (!event.memberDocId) {
          Alert.alert('Erreur', 'Impossible de retrouver votre dossier membre.');
          return;
        }
        const coachingDocRef = doc(
          db,
          'gyms',
          gymId,
          'members',
          event.memberDocId,
          'coaching_sessions',
          event.realId
        );
        await updateDoc(coachingDocRef, {
          status: isPresent ? 'confirmed' : 'declined',
        });

        if (isPresent) {
          notifyGym(
            gymId,
            'Coaching Confirmé ✅',
            `${userName} a confirmé sa présence pour le coaching de ${event.time}.`,
            { screen: 'Dashboard' }
          ).catch(() => {});
        }
      } else {
        const dateKey = getDateKey();
        const safeTime = (event.time || '0000').replace(/[^a-zA-Z0-9]/g, '');
        const docId = `${dateKey}_${safeTime}_${user.uid}`;
        const attendanceRef = doc(db, 'gyms', gymId, 'attendances', docId);

        if (isPresent) {
          await setDoc(attendanceRef, {
            userId: user.uid,
            userName: userName,
            status: 'present',
            timestamp: serverTimestamp(),
            date: now.toISOString(),
            checkInTime: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            activity: event.title || 'Cours Collectif',
            time: event.time || '',
          });

          notifyGym(
            gymId,
            'Nouvelle Présence 🏃',
            `${userName} participe au cours : ${event.title} (${event.time})`,
            { screen: 'Dashboard' }
          ).catch(() => {});
        } else {
          await setDoc(attendanceRef, {
            userId: user.uid,
            userName: userName,
            status: 'absent',
            timestamp: serverTimestamp(),
            date: now.toISOString(),
            checkInTime: null,
            activity: event.title || 'Cours Collectif',
            time: event.time || '',
          });

          notifyGym(
            gymId,
            'Annulation/Absence ⚠️',
            `${userName} ne viendra pas au cours de ${event.time}.`,
            { screen: 'Dashboard' }
          ).catch(() => {});
        }
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Erreur', 'Impossible de mettre à jour le statut');
    }
  };

  const handleSubmitReview = async () => {
    if (!myReviewText.trim()) return;
    setSendingReview(true);
    try {
      const user = auth.currentUser;
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.exists() ? userDoc.data() : {};
      const userName = userData.firstName
        ? `${userData.firstName} ${userData.lastName ? userData.lastName[0] + '.' : ''}`
        : 'Membre';

      await addDoc(collection(db, 'gyms', gymId, 'sessionReviews'), {
        sessionId: syncSessionId,
        userId: user.uid,
        userName: userName,
        userPhoto: userData.photoURL || null,
        rating: myRating,
        text: myReviewText,
        createdAt: serverTimestamp(),
      });

      notifyGym(gymId, 'Nouvel Avis ⭐', `${userName} a noté le cours : ${event.title}`, {
        screen: 'Reviews',
      }).catch(() => {});

      setMyReviewText('');
      setMyRating(5);
    } catch (e) {
      Alert.alert('Erreur', 'Envoi impossible');
    } finally {
      setSendingReview(false);
    }
  };

  const getStatusColor = () => {
    if (isBooking) return theme.colors.yellow;
    if (isCoaching && event.status === 'proposed') return theme.colors.info;
    if (attendance.status === 'absent') return theme.colors.danger;
    if (attendance.isPresent) return theme.colors.primary;

    const [h, m] = (event.time || '00:00').split(':').map(Number);
    const evtDate = new Date();
    evtDate.setHours(h, m, 0, 0);
    const diff = (evtDate - new Date()) / 60000;

    if (diff < -90) return theme.colors.danger;
    if (diff <= 30 && diff >= -90) return theme.colors.warning;
    return dark ? 'rgba(255,255,255,0.2)' : theme.colors.border;
  };

  const borderColor = getStatusColor();
  const coachesList = Array.isArray(event.coaches)
    ? event.coaches
    : event.coach
      ? [event.coach]
      : [];

  return (
    <View style={styles.eventContainer}>
      <TouchableOpacity
        style={[
          styles.widget,
          dark ? styles.widgetDark : styles.widgetLight,
          { borderLeftColor: borderColor },
          // FIX : Suppression du changement de background color lors de la validation
        ]}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          onToggle(event.id);
        }}
        activeOpacity={0.8}
      >
        <TouchableOpacity 
          style={styles.checkboxContainer}
          onPress={() => {
            if (!isBooking) {
              handleMarkPresence(!attendance.isPresent);
            }
          }}
          disabled={isBooking}
          activeOpacity={0.6}
        >
          {isBooking ? (
            <View style={[styles.checkbox, { borderColor: theme.colors.yellow, backgroundColor: theme.colors.yellow }]}>
              <Trophy size={12} color={theme.colors.background} />
            </View>
          ) : attendance.status === 'absent' ? (
            <View style={[styles.checkbox, { borderColor: theme.colors.danger, backgroundColor: theme.colors.danger }]}>
              <UserX size={12} color={theme.colors.text} />
            </View>
          ) : (
            <View
              style={[
                styles.checkbox,
                attendance.isPresent
                  ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
                  : { borderColor: 'rgba(255,255,255,0.2)' },
              ]}
            >
              {attendance.isPresent && <Check size={12} color={theme.colors.background} strokeWidth={4} />}
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.eventContent}>
          <View style={styles.eventHeader}>
            <Text
              style={[
                styles.time,
                dark && styles.darkText,
                (attendance.isPresent || attendance.status === 'absent') && styles.completedText,
              ]}
            >
              {event.time} - {event.endTime}
            </Text>

            {attendance.isPresent && !isBooking && !isCoaching && (
              <View style={styles.checkInBadge}>
                <Clock size={10} color={theme.colors.primary} style={{ marginRight: 4 }} />
                <Text style={styles.checkInText}>{attendance.checkInTime}</Text>
              </View>
            )}
            {attendance.status === 'absent' && (
              <View style={[styles.checkInBadge, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
                <Text style={[styles.checkInText, { color: theme.colors.danger }]}>Absent</Text>
              </View>
            )}
            {event.status === 'proposed' &&
              isCoaching &&
              attendance.status !== 'confirmed' &&
              attendance.status !== 'declined' && (
                <View style={[styles.checkInBadge, { backgroundColor: 'rgba(0, 122, 255, 0.2)' }]}>
                  <Text style={[styles.checkInText, { color: theme.colors.info }]}>À valider</Text>
                </View>
              )}
          </View>
          <Text style={[styles.title, dark && styles.darkText]} numberOfLines={1}>
            {event.title}
          </Text>
          <Text style={[styles.subtitle, dark && styles.darkSubtext]} numberOfLines={1}>
            {event.location}
          </Text>
        </View>

        <View style={styles.chevron}>
          {isExpanded ? (
            <ChevronUp size={16} color="rgba(255,255,255,0.3)" />
          ) : (
            <ChevronDown size={16} color="rgba(255,255,255,0.3)" />
          )}
        </View>
      </TouchableOpacity>

      {isExpanded && !isBooking && (
        <View style={styles.expandedContent}>
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'details' && styles.tabActive]}
              onPress={() => setActiveTab('details')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'details' ? styles.tabTextActive : styles.tabTextInactive,
                ]}
              >
                Détails
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'reviews' && styles.tabActive]}
              onPress={() => setActiveTab('reviews')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'reviews' ? styles.tabTextActive : styles.tabTextInactive,
                ]}
              >
                Avis
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tabContentArea}>
            {activeTab === 'details' && (
              <View>
                {coachesList.length > 0 && (
                  <View style={styles.coachSection}>
                    <Text style={styles.label}>Encadrement</Text>
                    <View style={styles.coachRow}>
                      {coachesList.map((c, i) => (
                        <View key={i} style={styles.coachBadge}>
                          <User size={12} color={theme.colors.primary} style={{ marginRight: 6 }} />
                          <Text style={styles.coachText}>{c}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
                <Text style={styles.detailText}>{event.details}</Text>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: 'rgba(52, 199, 89, 0.15)' },
                      attendance.isPresent && { opacity: 0.5 },
                    ]}
                    onPress={() => handleMarkPresence(true)}
                    disabled={attendance.isPresent}
                  >
                    <UserCheck size={18} color={theme.colors.primary} />
                    <Text style={[styles.actionBtnText, { color: theme.colors.primary }]}>
                      {attendance.isPresent ? 'Validé' : 'Je participe'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: 'rgba(255, 69, 58, 0.15)' },
                      attendance.status === 'absent' && { opacity: 0.5 },
                    ]}
                    onPress={() => handleMarkPresence(false)}
                    disabled={attendance.status === 'absent'}
                  >
                    <UserX size={18} color={theme.colors.danger} />
                    <Text style={[styles.actionBtnText, { color: theme.colors.danger }]}>
                      {attendance.status === 'absent'
                        ? 'Déclaré Absent'
                        : attendance.isPresent
                          ? 'Annuler'
                          : 'Absent'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === 'reviews' && (
              <View>
                {loadingReviews ? (
                  <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 10 }} />
                ) : (
                  <View>
                    {reviews.length === 0 ? (
                      <Text style={styles.emptyReviews}>Aucun avis pour le moment.</Text>
                    ) : (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.reviewsScroll}
                      >
                        {reviews.map((rev) => (
                          <View key={rev.id} style={styles.reviewCard}>
                            <View style={styles.reviewHeader}>
                              {rev.userPhoto ? (
                                <Image
                                  source={{ uri: rev.userPhoto }}
                                  style={styles.reviewAvatar}
                                />
                              ) : (
                                <View style={styles.reviewAvatarPlaceholder}>
                                  <Text style={styles.reviewAvatarLetter}>{rev.userName?.[0]}</Text>
                                </View>
                              )}
                              <View style={{ flex: 1 }}>
                                <Text style={styles.reviewName} numberOfLines={1}>
                                  {rev.userName}
                                </Text>
                                <Text style={styles.reviewTime}>{getTimeAgo(rev.createdAt)}</Text>
                              </View>
                            </View>
                            <View style={styles.reviewStars}>
                              {Array.from({ length: rev.rating || 5 }).map((_, k) => (
                                <Star key={k} size={10} color={theme.colors.yellow} fill={theme.colors.yellow} />
                              ))}
                            </View>
                            <Text style={styles.reviewText} numberOfLines={3}>
                              {rev.text}
                            </Text>
                          </View>
                        ))}
                      </ScrollView>
                    )}
                  </View>
                )}

                <View style={styles.reviewForm}>
                  <Text style={styles.label}>Laisser un avis</Text>
                  <View style={styles.starsSelector}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <TouchableOpacity key={i} onPress={() => setMyRating(i + 1)}>
                        <Star
                          size={24}
                          color={i + 1 <= myRating ? theme.colors.yellow : '#444'}
                          fill={i + 1 <= myRating ? theme.colors.yellow : 'transparent'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.reviewInput}
                      placeholder="Votre avis sur la séance..."
                      placeholderTextColor="#666"
                      value={myReviewText}
                      onChangeText={setMyReviewText}
                    />
                    <TouchableOpacity
                      style={styles.sendBtn}
                      onPress={handleSubmitReview}
                      disabled={sendingReview || !myReviewText.trim()}
                    >
                      {sendingReview ? (
                        <ActivityIndicator color={theme.colors.background} size="small" />
                      ) : (
                        <Send size={18} color={theme.colors.background} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

export const DailyWidgets = ({ events, dark }) => {
  const [expandedId, setExpandedId] = useState(null);

  const toggleEvent = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <View style={styles.container}>
      {events.map((event, index) => (
        <SingleEventWidget
          key={event.id || index}
          event={event}
          dark={dark}
          expandedId={expandedId}
          onToggle={toggleEvent}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 8 },
  eventContainer: { marginBottom: 2 },
  widget: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 18,
    borderLeftWidth: 5,
    minHeight: 80,
    zIndex: 10,
  },
  widgetLight: { backgroundColor: theme.colors.text },
  widgetDark: { backgroundColor: theme.colors.card, borderWidth: 1, borderColor: theme.colors.border },
  checkboxContainer: { marginRight: 14, marginTop: 4, padding: 4 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventContent: { flex: 1 },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  time: { fontSize: 13, fontWeight: '700', color: '#1D1D1F' },
  checkInBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  checkInText: { fontSize: 10, fontWeight: '800', color: theme.colors.primary },
  title: { fontSize: 17, fontWeight: '700', color: '#1D1D1F', marginBottom: 2 },
  subtitle: { fontSize: 13, color: theme.colors.textDim, fontWeight: '500' },
  darkText: { color: theme.colors.text },
  darkSubtext: { color: 'rgba(255,255,255,0.5)' },
  completedText: { textDecorationLine: 'line-through', color: 'rgba(255,255,255,0.3)' },
  chevron: { paddingLeft: 10, paddingTop: 6 },
  expandedContent: {
    backgroundColor: theme.colors.card,
    marginTop: -10,
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderTopWidth: 0,
    zIndex: 0,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: theme.colors.primary },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: theme.colors.background, fontWeight: '700' },
  tabTextInactive: { color: 'rgba(255,255,255,0.6)' },
  coachSection: { marginBottom: 12 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  coachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  coachBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  coachText: { color: theme.colors.text, fontSize: 12, fontWeight: '600' },
  detailText: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 20, marginBottom: 20 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  actionBtnText: { fontWeight: '700', fontSize: 14 },
  reviewsScroll: { gap: 10, paddingBottom: 10 },
  reviewCard: {
    width: 200,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginRight: 10,
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  reviewAvatar: { width: 30, height: 30, borderRadius: 15 },
  reviewAvatarPlaceholder: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewAvatarLetter: { color: theme.colors.text, fontWeight: '700' },
  reviewName: { color: theme.colors.text, fontSize: 12, fontWeight: '700', flex: 1 },
  reviewTime: { color: 'rgba(255,255,255,0.3)', fontSize: 10 },
  reviewStars: { flexDirection: 'row', gap: 2, marginBottom: 4 },
  reviewText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, lineHeight: 16 },
  emptyReviews: {
    color: 'rgba(255,255,255,0.3)',
    fontStyle: 'italic',
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 10,
  },
  reviewForm: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 16,
    marginTop: 5,
  },
  starsSelector: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  inputRow: { flexDirection: 'row', gap: 10 },
  reviewInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: theme.colors.text,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});