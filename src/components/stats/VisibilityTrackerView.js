/* ========================= src/components/stats/VisibilityTrackerView.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import VisibilityDashboard from './VisibilityDashboard';
import VisibilityModal from './VisibilityModal';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function VisibilityTrackerView({
  trackers = [],
  onAddTracker,
  onDeleteTracker,
  onAddEntry,
  onUpdateTracker,
  viewMode,
  selectedDate,
}) {
  const [expandedTrackerId, setExpandedTrackerId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingTracker, setEditingTracker] = useState(null);

  const toggleTracker = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedTrackerId(expandedTrackerId === id ? null : id);
  };

  const handleEdit = (tracker) => {
    setEditingTracker(tracker);
    setShowModal(true);
  };

  const handleDelete = (tracker) => {
    Alert.alert('Masquer', `Masquer le suivi "${tracker.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Masquer', style: 'destructive', onPress: () => onDeleteTracker(tracker.id) },
    ]);
  };

  const handleAddTrackerWrapper = (trackerData) => {
    if (editingTracker) onUpdateTracker(editingTracker.id, trackerData);
    else onAddTracker(trackerData);
    setShowModal(false);
    setEditingTracker(null);
  };

  const getProgressPercentage = (tracker) => {
    if (!tracker.target) return 0;
    return Math.min((tracker.currentValue / tracker.target) * 100, 100);
  };

  const getProgressColor = (tracker) => tracker.color || '#32ADE6';

  const visTypes = [
    { id: 'traffic', name: 'Trafic', icon: 'eye', color: '#32ADE6' },
    { id: 'acquisition', name: 'Nouveaux', icon: 'person-add', color: '#34C759' },
    { id: 'churn', name: 'Départs', icon: 'person-remove', color: '#FF3B30' },
    { id: 'time', name: 'Temps', icon: 'timer', color: '#FFD60A' },
    { id: 'engagement', name: 'Engagement', icon: 'finger-print', color: '#AF52DE' },
  ];

  const getIconColor = (tracker) => tracker.color || '#32ADE6';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <VisibilityDashboard trackers={trackers} viewMode={viewMode} selectedDate={selectedDate} />

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Visibilité & Membres</Text>
            <Text style={styles.subtitle}>{trackers.length} indicateurs suivis</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => {
              setEditingTracker(null);
              setShowModal(true);
            }}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {trackers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="analytics-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={styles.emptyText}>Aucun suivi configuré</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => setShowModal(true)}>
              <Text style={styles.emptyButtonText}>Ajouter une source</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.trackersContainer}>
            {trackers.map((tracker) => {
              const progress = getProgressPercentage(tracker);
              const progressColor = getProgressColor(tracker);
              const vType = visTypes.find((t) => t.id === tracker.type) || visTypes[0];
              const isExpanded = expandedTrackerId === tracker.id;
              const iconColor = getIconColor(tracker);

              return (
                <View key={tracker.id} style={styles.trackerContainer}>
                  <TouchableOpacity
                    style={[
                      styles.widget,
                      isExpanded && styles.widgetExpanded,
                      { borderLeftColor: tracker.color || vType.color },
                    ]}
                    onPress={() => toggleTracker(tracker.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.typeIconContainer}>
                      <View style={[styles.typeIcon, { backgroundColor: iconColor }]}>
                        <Ionicons name={tracker.icon || vType.icon} size={16} color="#FFFFFF" />
                      </View>
                    </View>
                    <View style={styles.trackerContent}>
                      <View style={styles.trackerHeader}>
                        <View style={styles.trackerTitleContainer}>
                          <Text style={styles.trackerName} numberOfLines={1}>
                            {tracker.name}
                          </Text>
                          <Text style={styles.trackerType}>SYNC AUTO • {vType.name}</Text>
                        </View>
                        <View style={styles.headerRight}>
                          <Text style={[styles.progressPercent, { color: progressColor }]}>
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
                      <View style={styles.progressBar}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${progress}%`, backgroundColor: progressColor },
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
                          Données synchronisées automatiquement.
                        </Text>
                      </View>
                      <View style={styles.managementActions}>
                        <TouchableOpacity
                          style={styles.editButton}
                          onPress={() => handleEdit(tracker)}
                        >
                          <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.editButtonText}>Modifier Objectif</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.deleteButton}
                          onPress={() => handleDelete(tracker)}
                        >
                          <Ionicons name="eye-off-outline" size={16} color="#FF453A" />
                          <Text style={styles.deleteButtonText}>Masquer</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
      <VisibilityModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onAddTracker={handleAddTrackerWrapper}
        editingTracker={editingTracker}
      />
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
  addButton: { padding: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12 },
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
  emptyButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
  },
  emptyButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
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
  managementActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
  },
  editButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 10,
    backgroundColor: 'rgba(255, 69, 58, 0.15)',
    borderRadius: 8,
  },
  deleteButtonText: { color: '#FF453A', fontSize: 14, fontWeight: '600' },
  autoInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(50, 173, 230, 0.1)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  autoInfoText: { color: '#32ADE6', fontSize: 12, flex: 1, lineHeight: 16 },
});
