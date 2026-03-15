/* ========================= app/calendar/index.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Calendar as CalendarIcon,
  Trophy,
  User,
  Users,
} from 'lucide-react-native';
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { auth, db } from '../../src/config/firebase';
import {
  collection,
  doc,
  query,
  where,
  onSnapshot,
  getDoc,
  getDocs,
  collectionGroup,
} from 'firebase/firestore';

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const addMinutesToTime = (time, duration) => {
  if (!time || !duration) return time;
  const [h, m] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m + parseInt(duration), 0, 0);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function CalendarScreen() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [isGymAccount, setIsGymAccount] = useState(null); // null = loading check

  // DATA STATES
  const [classes, setClasses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [coachings, setCoachings] = useState([]);

  // 1. DÉTECTION DU RÔLE (Gym ou User ?)
  useEffect(() => {
    const checkRole = async () => {
      const user = auth.currentUser;
      if (!user) return;

      // On regarde si un doc existe dans "gyms" avec cet ID
      const gymDoc = await getDoc(doc(db, 'gyms', user.uid));
      setIsGymAccount(gymDoc.exists());
    };
    checkRole();
  }, []);

  // 2. CHARGEMENT DES DONNÉES SELON LE RÔLE
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || isGymAccount === null) return;

    let unsubClasses, unsubBookings, unsubCoachings;
    const unsubList = [];

    // --- SCÉNARIO A : COMPTE SALLE (GÉRANT) ---
    if (isGymAccount) {
      // A1. Mes Cours (Planning Offres)
      unsubClasses = onSnapshot(doc(db, 'gyms', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          let allSessions = [];
          if (data.offers) {
            data.offers.forEach((offer) => {
              if (offer.planning) {
                offer.planning.forEach((p) =>
                  allSessions.push({
                    ...p,
                    gymName: 'Mon Club',
                    type: 'class',
                    sourceOffer: offer.name,
                  })
                );
              }
            });
          }
          setClasses(allSessions);
        }
      });

      // A2. Réservations Reçues (Mes terrains)
      const qBook = query(collection(db, 'bookings'), where('gymId', '==', user.uid));
      unsubBookings = onSnapshot(qBook, (snap) => {
        setBookings(
          snap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            type: 'booking',
            clientName: d.data().userName, // Nom du client qui a réservé
          }))
        );
      });

      // A3. Coachings Donnés (Je suis le coach)
      const qCoach = query(
        collectionGroup(db, 'coaching_sessions'),
        where('coachId', '==', user.uid)
      );
      unsubCoachings = onSnapshot(qCoach, (snap) => {
        const sessions = snap.docs
          .map((d) => ({ id: d.id, ...d.data(), type: 'coaching' }))
          .filter((s) => s.status !== 'declined' && s.status !== 'cancelled')
          .map((s) => {
            // Parsing Date Custom DD/MM
            let dateObj = new Date();
            if (s.date && s.date.includes('/')) {
              const [d, m] = s.date.split('/');
              dateObj = new Date(new Date().getFullYear(), parseInt(m) - 1, parseInt(d));
            }
            return {
              ...s,
              dateObj,
              startTime: s.time,
              endTime: addMinutesToTime(s.time, s.duration),
              otherPartyName: s.studentName,
            };
          });
        setCoachings(sessions);
        setLoading(false);
      });
    }

    // --- SCÉNARIO B : COMPTE ÉLÈVE (SPORTIF) ---
    else {
      // B1. Cours (Via Abonnements)
      const fetchStudentClasses = async () => {
        const memSnap = await getDocs(collection(db, 'users', user.uid, 'memberships'));
        const activeMems = memSnap.docs
          .filter((d) => d.data().status === 'active')
          .map((d) => d.data());

        let allSessions = [];
        for (const mem of activeMems) {
          const gDoc = await getDoc(doc(db, 'gyms', mem.gymId));
          if (gDoc.exists()) {
            const gData = gDoc.data();
            if (gData.offers) {
              gData.offers.forEach((offer) => {
                // On prend les cours si l'abo correspond ou est illimité ("Aucune" souvent utilisé pour accès global dans ton code précédent)
                if (!mem.offerName || mem.offerName === 'Aucune' || mem.offerName === offer.name) {
                  if (offer.planning) {
                    offer.planning.forEach((p) =>
                      allSessions.push({
                        ...p,
                        gymName: gData.gymName,
                        type: 'class',
                        sourceOffer: offer.name,
                      })
                    );
                  }
                }
              });
            }
          }
        }
        setClasses(allSessions);
      };
      fetchStudentClasses();

      // B2. Mes Réservations (Bookings)
      const qBook = query(collection(db, 'bookings'), where('userId', '==', user.uid));
      unsubBookings = onSnapshot(qBook, async (snap) => {
        const list = [];
        for (const d of snap.docs) {
          const bData = d.data();
          let gymName = 'Salle';
          // Petit fetch pour le nom de la salle si besoin
          if (bData.gymId) {
            try {
              const g = await getDoc(doc(db, 'gyms', bData.gymId));
              if (g.exists()) gymName = g.data().gymName;
            } catch (e) {}
          }
          list.push({ id: d.id, ...bData, type: 'booking', gymName });
        }
        setBookings(list);
      });

      // B3. Coachings Suivis (Je suis l'élève)
      // On doit trouver les ID membres dans chaque salle
      const fetchStudentCoachings = async () => {
        // Note: On écoute globalement les sessions où studentId == user.uid si tu stockes studentId
        // Sinon on itère comme avant. Supposons studentId stocké pour simplifier ou méthode itérative.
        // Méthode Itérative (plus sûre avec ta structure actuelle):
        const memSnap = await getDocs(collection(db, 'users', user.uid, 'memberships'));
        const gymIds = memSnap.docs.map((d) => d.data().gymId);

        let allSubs = [];
        for (const gId of gymIds) {
          const memQuery = query(
            collection(db, 'gyms', gId, 'members'),
            where('userId', '==', user.uid)
          );
          const mSnap = await getDocs(memQuery);
          if (!mSnap.empty) {
            const mId = mSnap.docs[0].id;
            const sub = onSnapshot(
              collection(db, 'gyms', gId, 'members', mId, 'coaching_sessions'),
              (csSnap) => {
                const sess = csSnap.docs
                  .map((d) => ({ id: d.id, ...d.data(), type: 'coaching' }))
                  .filter((s) => s.status !== 'declined');
                // Parsing Date
                const parsed = sess.map((s) => {
                  let dateObj = new Date();
                  if (s.date && s.date.includes('/')) {
                    const [d, m] = s.date.split('/');
                    dateObj = new Date(new Date().getFullYear(), parseInt(m) - 1, parseInt(d));
                  }
                  return {
                    ...s,
                    dateObj,
                    startTime: s.time,
                    endTime: addMinutesToTime(s.time, s.duration),
                    otherPartyName: 'Coach',
                    gymId: gId,
                  };
                });
                setCoachings((prev) => {
                  // Merge intelligent pour éviter doublons si plusieurs salles
                  const otherGyms = prev.filter((p) => p.gymId !== gId);
                  return [...otherGyms, ...parsed];
                });
              }
            );
            allSubs.push(sub);
          }
        }
        // Cleanup function pour ces sous-listeners
        unsubCoachings = () => allSubs.forEach((u) => u());
        setLoading(false);
      };
      fetchStudentCoachings();
    }

    return () => {
      unsubClasses && unsubClasses();
      unsubBookings && unsubBookings();
      unsubCoachings && unsubCoachings();
    };
  }, [isGymAccount]);

  // 3. LOGIQUE D'AFFICHAGE COMMUN
  const getEventsForSelectedDate = () => {
    const dayNameMap = {
      0: 'Dimanche',
      1: 'Lundi',
      2: 'Mardi',
      3: 'Mercredi',
      4: 'Jeudi',
      5: 'Vendredi',
      6: 'Samedi',
    };
    const dayString = dayNameMap[selectedDate.getDay()];
    const dateString = selectedDate.toDateString();

    // Filter Classes
    const dayClasses = classes.filter((c) => c.day === dayString);

    // Filter Bookings
    const dayBookings = bookings
      .filter((b) => {
        const d = new Date(b.startTime);
        return d.toDateString() === dateString;
      })
      .map((b) => ({
        ...b,
        startTime: new Date(b.startTime).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        endTime: new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        activity: `Terrain ${b.courtNumber}`,
      }));

    // Filter Coachings
    const dayCoachings = coachings.filter(
      (c) => c.dateObj && c.dateObj.toDateString() === dateString
    );

    const all = [...dayClasses, ...dayBookings, ...dayCoachings];
    return all.sort((a, b) => a.startTime.localeCompare(b.startTime));
  };

  const currentEvents = getEventsForSelectedDate();

  const changeDate = (days) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const renderWeekView = () => {
    const currentDay = selectedDate.getDay();
    const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
    const mondayDate = new Date(selectedDate);
    mondayDate.setDate(selectedDate.getDate() - distanceToMonday);

    const weekDays = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(mondayDate);
      d.setDate(mondayDate.getDate() + i);
      return d;
    });

    return (
      <View style={styles.weekContainer}>
        <View style={styles.weekHeader}>
          {weekDays.map((d, i) => {
            const isToday = d.toDateString() === new Date().toDateString();
            const isSelected = d.toDateString() === selectedDate.toDateString();
            return (
              <TouchableOpacity
                key={i}
                style={[styles.dayCol, isSelected && styles.dayColSelected]}
                onPress={() => setSelectedDate(d)}
              >
                <Text style={[styles.dayName, isSelected && styles.dayNameSelected]}>
                  {DAYS[d.getDay()]}
                </Text>
                <View
                  style={[
                    styles.dayNumBg,
                    isSelected && styles.dayNumBgSelected,
                    isToday && !isSelected && styles.dayNumBgToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      isSelected && styles.dayNumSelected,
                      isToday && !isSelected && styles.dayNumToday,
                    ]}
                  >
                    {d.getDate()}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.eventsList} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>
            Programme du {DAYS[selectedDate.getDay()]} {selectedDate.getDate()}{' '}
            {MONTHS[selectedDate.getMonth()]}
          </Text>

          {loading ? (
            <ActivityIndicator color="#34C759" style={{ marginTop: 20 }} />
          ) : currentEvents.length > 0 ? (
            currentEvents.map((evt, i) => {
              const isBooking = evt.type === 'booking';
              const isCoaching = evt.type === 'coaching';

              // Code couleur & Infos contextuelles
              let borderColor = '#34C759'; // Class (Vert)
              let iconColor = '#34C759';
              let primaryText = evt.gymName; // Par défaut: Nom de la salle
              let secondaryText = evt.sourceOffer; // Par défaut: Offre liée

              if (isGymAccount) {
                // Si je suis la salle, je veux voir QUI vient
                if (isBooking) {
                  borderColor = '#FFD700';
                  iconColor = '#FFD700';
                  primaryText = `Client : ${evt.clientName}`;
                  secondaryText = 'Réservation Terrain';
                } else if (isCoaching) {
                  borderColor = '#BF5AF2';
                  iconColor = '#BF5AF2';
                  primaryText = `Élève : ${evt.otherPartyName || evt.studentName}`;
                  secondaryText = evt.status === 'proposed' ? 'À confirmer' : 'Confirmé';
                }
              } else {
                // Si je suis élève, je veux voir OÙ je vais
                if (isBooking) {
                  borderColor = '#FFD700';
                  iconColor = '#FFD700';
                  primaryText = evt.gymName;
                  secondaryText = 'Ma Réservation';
                } else if (isCoaching) {
                  borderColor = '#BF5AF2';
                  iconColor = '#BF5AF2';
                  primaryText = evt.gymName || 'Coaching';
                  secondaryText = evt.status === 'proposed' ? 'En attente validation' : 'Confirmé';
                }
              }

              return (
                <View key={i} style={[styles.eventCard, { borderLeftColor: borderColor }]}>
                  <View style={styles.eventTime}>
                    <Text
                      style={[
                        styles.timeStart,
                        { color: isBooking ? '#FFD700' : isCoaching ? '#BF5AF2' : '#FFF' },
                      ]}
                    >
                      {evt.startTime}
                    </Text>
                    <Text style={styles.timeEnd}>{evt.endTime}</Text>
                  </View>
                  <View style={styles.eventInfo}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={styles.eventTitle}>{evt.activity}</Text>
                      {isBooking && <Trophy size={14} color="#FFD700" />}
                      {isCoaching && <User size={14} color="#BF5AF2" />}
                      {!isBooking && !isCoaching && <Users size={14} color="#34C759" />}
                    </View>

                    <View style={styles.eventLoc}>
                      <MapPin size={12} color={iconColor} />
                      <Text style={[styles.eventGym, { color: 'rgba(255,255,255,0.8)' }]}>
                        {primaryText}
                      </Text>
                    </View>
                    {secondaryText && <Text style={styles.offerText}>{secondaryText}</Text>}
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <CalendarIcon size={40} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyText}>Aucun événement ce jour.</Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#050505', '#121212', '#1E1E1E']}
        style={StyleSheet.absoluteFillObject}
      />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft color="#FFF" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Mon Agenda</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.controls}>
          <Text style={styles.monthTitle}>
            {MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}
          </Text>
          <View style={styles.viewToggle}>
            <TouchableOpacity style={styles.toggleBtn} onPress={() => changeDate(-7)}>
              <ChevronLeft size={20} color="#FFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.toggleBtn} onPress={() => changeDate(7)}>
              <ChevronRight size={20} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
        {renderWeekView()}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFF' },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  monthTitle: { fontSize: 24, fontWeight: '800', color: '#FFF' },
  viewToggle: { flexDirection: 'row', gap: 10 },
  toggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  weekContainer: { flex: 1 },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  dayCol: { alignItems: 'center', gap: 8, width: 45 },
  dayName: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600' },
  dayNameSelected: { color: '#34C759' },
  dayNumBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  dayNumBgSelected: { backgroundColor: '#34C759' },
  dayNumBgToday: { borderWidth: 1, borderColor: '#34C759' },
  dayNum: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  dayNumSelected: { color: '#000', fontWeight: '800' },
  dayNumToday: { color: '#34C759' },
  eventsList: { paddingHorizontal: 24, paddingBottom: 40 },
  sectionTitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 16,
  },

  eventCard: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
  },

  eventTime: { marginRight: 16, alignItems: 'center', justifyContent: 'center', minWidth: 50 },
  timeStart: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  timeEnd: { color: 'rgba(255,255,255,0.4)', fontSize: 12 },

  eventInfo: { flex: 1, justifyContent: 'center' },
  eventTitle: { color: '#FFF', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  eventLoc: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  eventGym: { fontSize: 12, fontWeight: '500' },
  offerText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontStyle: 'italic' },

  emptyContainer: { alignItems: 'center', marginTop: 40, opacity: 0.5 },
  emptyText: {
    color: 'rgba(255,255,255,0.5)',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 10,
  },
});
