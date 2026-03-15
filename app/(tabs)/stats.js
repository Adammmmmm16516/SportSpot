/* ========================= app/(tabs)/stats.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { Activity, MapPin } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { auth, db } from '../../src/config/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

// IMPORT THEME & ENFANT
import { theme } from '../../src/theme/theme';
import StudentStatsTrackerView from '../../src/components/student-stats/StudentStatsTrackerView';

const TIME_MODES = [
  { id: 'daily', label: 'Jour' },
  { id: 'weekly', label: 'Semaine' },
  { id: 'monthly', label: 'Mois' },
  { id: 'yearly', label: 'Année' },
];

export default function StudentStatsScreen() {
  const [memberships, setMemberships] = useState([]);
  const [selectedGym, setSelectedGym] = useState(null);
  const [attendances, setAttendances] = useState([]);

  // ÉTATS TEMPORELS
  const [viewMode, setViewMode] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [loading, setLoading] = useState(true);

  // 1. Récupérer les salles de l'élève
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const q = collection(db, 'users', user.uid, 'memberships');
    const unsub = onSnapshot(q, (snap) => {
      const gyms = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setMemberships(gyms);
      // Sélection auto de la première salle
      if (gyms.length > 0 && !selectedGym) {
        setSelectedGym(gyms[0]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // 2. Récupérer l'historique pour la salle active (SYNCHRO ROBUSTE)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !selectedGym) return;

    // Sécurisation de l'ID de la salle
    const targetGymId = selectedGym.gymId || selectedGym.id;
    if (!targetGymId) return;

    // On récupère TOUT l'historique pour l'élève
    const qAtt = query(
      collection(db, 'gyms', targetGymId, 'attendances'),
      where('userId', '==', user.uid)
    );

    const unsub = onSnapshot(
      qAtt,
      (snap) => {
        const data = snap.docs.map((d) => {
          const rawData = d.data();

          // --- GESTION ROBUSTE DE LA DATE ---
          let dateStr = new Date().toISOString();
          // On vérifie timestamp (Firestore) ou date (String/Date)
          const t = rawData.timestamp || rawData.date;

          if (t) {
            if (t.toDate) {
              // C'est un Timestamp Firestore
              dateStr = t.toDate().toISOString();
            } else if (t instanceof Date) {
              // C'est un objet Date JS
              dateStr = t.toISOString();
            } else if (typeof t === 'string') {
              // C'est une string (ISO ou YYYY-MM-DD)
              // Si c'est YYYY-MM-DD, on ajoute l'heure pour éviter les décalages de fuseau
              if (t.length === 10) dateStr = new Date(t + 'T12:00:00').toISOString();
              else dateStr = t;
            }
          }

          return {
            id: d.id,
            value: 1,
            date: dateStr,
            // Normalisation : 'present', 'absent', 'late'
            status: rawData.status ? rawData.status.toLowerCase() : 'present',
          };
        });

        // Tri décroissant strict (plus récent en premier)
        data.sort((a, b) => new Date(b.date) - new Date(a.date));

        setAttendances(data);
      },
      (error) => {
        console.error('Erreur synchro attendances élève:', error);
      }
    );

    return () => unsub();
  }, [selectedGym]);

  // --- GESTION DATE ---
  const navigateDate = (dir) => {
    const d = new Date(selectedDate);
    if (viewMode === 'monthly') d.setMonth(d.getMonth() + dir);
    else if (viewMode === 'daily') d.setDate(d.getDate() + dir);
    else if (viewMode === 'weekly') d.setDate(d.getDate() + dir * 7);
    else if (viewMode === 'yearly') d.setFullYear(d.getFullYear() + dir);
    setSelectedDate(d);
  };

  const formatDate = () => {
    const locale = 'fr-FR';
    if (viewMode === 'monthly')
      return selectedDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    if (viewMode === 'daily')
      return selectedDate.toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
    if (viewMode === 'yearly') return selectedDate.getFullYear().toString();
    return (
      'Semaine du ' + selectedDate.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
    );
  };

  // Objet Tracker unique
  const studentTrackers = [
    {
      id: 'student_presence',
      name: 'Mes Passages',
      type: 'presence',
      currentValue: attendances.length,
      target: 12,
      entries: attendances, // Toutes les données synchronisées
      color: theme.colors.primary,
      icon: 'body',
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={theme.colors.backgroundGradient}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Mes Stats</Text>
            <Text style={styles.headerSubtitle}>Suivi d'activité</Text>
          </View>
          <View style={styles.iconCircle}>
            <Activity size={20} color={theme.colors.primary} />
          </View>
        </View>

        {/* 1. CHIPS SALLES */}
        {memberships.length > 0 && (
          <View style={{ marginBottom: 15, height: 40, alignItems: 'center' }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}
            >
              {memberships.map((gym) => {
                const isActive = selectedGym?.id === gym.id;
                
                // Utilisation du Theme pour remplacer la fonction hexToRgb
                const activeBg = isActive ? theme.colors.primaryTransparent : theme.colors.border;
                const borderColor = isActive ? theme.colors.primary : 'transparent';
                const textColor = isActive ? theme.colors.primary : theme.colors.textDim;

                return (
                  <TouchableOpacity
                    key={gym.id}
                    style={[
                      styles.chipButton,
                      { backgroundColor: activeBg, borderColor: borderColor, borderWidth: 1 },
                    ]}
                    onPress={() => setSelectedGym(gym)}
                  >
                    <MapPin size={12} color={textColor} />
                    <Text
                      style={[
                        styles.chipText,
                        { color: textColor, fontWeight: isActive ? '700' : '600' },
                      ]}
                    >
                      {gym.gymName || 'Salle'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* 2. CONTROLES TEMPORELS */}
        <View style={styles.timeControlContainer}>
          <View style={styles.modeSelector}>
            {TIME_MODES.map((mode) => (
              <TouchableOpacity
                key={mode.id}
                style={[styles.modeButton, viewMode === mode.id && styles.modeButtonActive]}
                onPress={() => setViewMode(mode.id)}
              >
                <Text style={[styles.modeText, viewMode === mode.id && styles.modeTextActive]}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.dateNavigator}>
            <TouchableOpacity onPress={() => navigateDate(-1)} style={styles.arrowButton}>
              <Ionicons name="chevron-back" size={20} color={theme.colors.text} />
            </TouchableOpacity>
            <Text style={styles.dateText}>{formatDate()}</Text>
            <TouchableOpacity onPress={() => navigateDate(1)} style={styles.arrowButton}>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. VUE TRACKER & DASHBOARD */}
        {selectedGym ? (
          <View style={styles.trackerWrapper}>
            <StudentStatsTrackerView
              trackers={studentTrackers}
              viewMode={viewMode}
              selectedDate={selectedDate}
            />
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Aucune salle trouvée.</Text>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
    marginBottom: 15,
  },
  headerTitle: { fontSize: 30, fontWeight: '800', color: theme.colors.text },
  headerSubtitle: { fontSize: 14, color: theme.colors.textDim, marginTop: 2 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },

  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  chipText: { fontSize: 13 },

  timeControlContainer: { paddingHorizontal: 24, marginBottom: 10 },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modeButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  modeButtonActive: { backgroundColor: theme.colors.border },
  modeText: { color: theme.colors.textDim, fontSize: 12, fontWeight: '600' },
  modeTextActive: { color: theme.colors.text, fontWeight: '700' },
  dateNavigator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  arrowButton: { padding: 8, borderRadius: 8, backgroundColor: theme.colors.border },
  dateText: { color: theme.colors.text, fontSize: 15, fontWeight: '700', textTransform: 'capitalize' },

  trackerWrapper: {
    flex: 1,
    paddingBottom: 20, // Empêche le contenu d'être mangé par la barre de navigation basse
  },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: theme.colors.textDim, fontSize: 16 },
});