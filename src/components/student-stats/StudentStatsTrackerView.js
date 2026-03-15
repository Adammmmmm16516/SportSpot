/* ========================= src/components/student-stats/StudentStatsTrackerView.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import StudentStatsDashboard from './StudentStatsDashboard';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function StudentStatsTrackerView({ trackers = [], viewMode, selectedDate }) {
  const [expandedTrackerId, setExpandedTrackerId] = useState(null);

  const toggleTracker = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedTrackerId(expandedTrackerId === id ? null : id);
  };

  // Calcul pourcentage pour la barre de progression (Objectif vs Réel)
  const getProgressPercentage = (tracker) => {
    if (!tracker.target) return 0;
    return Math.min((tracker.currentValue / tracker.target) * 100, 100);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* DASHBOARD GRAPHIQUE */}
        <StudentStatsDashboard
          trackers={trackers}
          viewMode={viewMode}
          selectedDate={selectedDate}
        />

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Assiduité</Text>
            <Text style={styles.subtitle}>{trackers.length} métrique suivie</Text>
          </View>
          {/* Pas de bouton "+" pour l'élève, c'est auto */}
        </View>

        {trackers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={styles.emptyText}>Aucune donnée disponible</Text>
          </View>
        ) : (
          <View style={styles.trackersContainer}>
            {trackers.map((tracker) => {
              const progress = getProgressPercentage(tracker);
              const isExpanded = expandedTrackerId === tracker.id;

              return (
                <View key={tracker.id} style={styles.trackerContainer}>
                  <TouchableOpacity
                    style={[
                      styles.widget,
                      isExpanded && styles.widgetExpanded,
                      { borderLeftColor: tracker.color },
                    ]}
                    onPress={() => toggleTracker(tracker.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.typeIconContainer}>
                      <View style={[styles.typeIcon, { backgroundColor: tracker.color }]}>
                        <Ionicons name="body" size={16} color="#FFFFFF" />
                      </View>
                    </View>
                    <View style={styles.trackerContent}>
                      <View style={styles.trackerHeader}>
                        <View style={styles.trackerTitleContainer}>
                          <Text style={styles.trackerName} numberOfLines={1}>
                            {tracker.name}
                          </Text>
                          <Text style={styles.trackerType}>OBJECTIF: {tracker.target} / MOIS</Text>
                        </View>
                        <View style={styles.headerRight}>
                          <Text style={[styles.progressPercent, { color: tracker.color }]}>
                            {progress.toFixed(0)}%
                          </Text>
                          <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color="rgba(255,255,255,0.3)"
                            style={{ marginLeft: 4 }}
                          />
                        </View>
                      </View>
                      <View style={styles.progressSection}>
                        <View style={styles.progressStats}>
                          <Text style={styles.currentValue}>{tracker.currentValue}</Text>
                          <Text style={styles.targetValue}>/ {tracker.target}</Text>
                        </View>
                      </View>
                      <View style={styles.progressBar}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${progress}%`, backgroundColor: tracker.color },
                          ]}
                        />
                      </View>
                    </View>
                  </TouchableOpacity>

                  {isExpanded && (
                    <View style={styles.detail}>
                      <View style={styles.autoInfo}>
                        <Ionicons
                          name="information-circle"
                          size={18}
                          color="rgba(255,255,255,0.5)"
                        />
                        <Text style={styles.autoInfoText}>
                          Vos passages sont enregistrés automatiquement lors de vos scans ou
                          réservations.
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
    marginTop: 20,
  },
  title: { fontSize: 32, fontWeight: '700', color: '#FFFFFF' },
  subtitle: { fontSize: 16, color: 'rgba(255,255,255,0.7)', marginTop: 4 },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    borderStyle: 'dashed',
  },
  emptyText: { color: 'rgba(255,255,255,0.8)', fontSize: 18, fontWeight: '600', marginTop: 16 },

  trackersContainer: { gap: 8 },
  trackerContainer: { marginBottom: 4 },
  widget: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    minHeight: 80,
  },
  widgetExpanded: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottomWidth: 0 },
  typeIconContainer: { marginRight: 12, marginTop: 2 },
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerContent: { flex: 1 },
  trackerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  trackerTitleContainer: { flex: 1, marginRight: 8 },
  trackerName: { fontSize: 16, fontWeight: '600', color: '#FFFFFF', marginBottom: 2 },
  trackerType: { fontSize: 13, color: 'rgba(255,255,255,0.6)' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressPercent: { fontSize: 15, fontWeight: '700' },
  progressSection: { marginBottom: 8 },
  progressStats: { flexDirection: 'row', alignItems: 'baseline' },
  currentValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  targetValue: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginLeft: 4 },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },

  detail: {
    marginTop: -2,
    padding: 16,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  autoInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    padding: 12,
    borderRadius: 12,
  },
  autoInfoText: { color: '#34C759', fontSize: 12, flex: 1, lineHeight: 16 },
});
