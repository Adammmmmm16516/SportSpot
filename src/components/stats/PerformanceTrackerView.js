/* ========================= src/components/stats/PerformanceTrackerView.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import PerformanceDashboard from './PerformanceDashboard';
import PerformanceModal from './PerformanceModal';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function PerformanceTrackerView({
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
  const [customAmount, setCustomAmount] = useState('');

  const toggleTracker = (id) => {
    if (expandedTrackerId === id) {
      setCustomAmount('');
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedTrackerId(expandedTrackerId === id ? null : id);
  };

  // --- LOGIQUE VALEURS INTELLIGENTES (SPORT) ---
  const getQuickAddOptions = (tracker) => {
    const { type, unit } = tracker;

    // 1. Force (Plaques de poids)
    if (type === 'strength') {
      return [1.25, 2.5, 5, 10]; // kg (Plaques standards)
    }
    // 2. Cardio (Distance/Temps)
    if (type === 'cardio') {
      if (unit === 'km') return [1, 2, 5, 10];
      if (unit === 'min') return [10, 20, 30, 60];
      return [1, 5, 10];
    }
    // 3. Poids du corps (Reps)
    if (type === 'bodyweight') {
      return [1, 5, 10, 20];
    }
    // 4. Crossfit (Temps ou Rounds)
    if (type === 'crossfit') {
      return [1, 2, 5];
    }

    return [1, 5, 10]; // Fallback
  };

  const handleQuickAdd = (trackerId, value) => {
    onAddEntry(trackerId, {
      value,
      date: selectedDate.toISOString(),
    });
  };

  const handleCustomEntry = (trackerId) => {
    const amount = Number(customAmount);
    if (isNaN(amount) || amount <= 0) return;
    onAddEntry(trackerId, {
      value: amount,
      date: selectedDate.toISOString(),
    });
    setCustomAmount('');
  };

  const handleEdit = (tracker) => {
    setEditingTracker(tracker);
    setShowModal(true);
  };

  const handleDelete = (tracker) => {
    Alert.alert('Supprimer', `Supprimer "${tracker.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => onDeleteTracker(tracker.id) },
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

  const getProgressColor = (progress) => {
    return progress >= 100 ? '#34C759' : '#FFD60A';
  };

  const perfTypes = [
    { id: 'strength', name: 'Force', icon: 'barbell', color: '#FF3B30' },
    { id: 'cardio', name: 'Cardio', icon: 'bicycle', color: '#007AFF' },
    { id: 'bodyweight', name: 'PdC', icon: 'body', color: '#34C759' },
    { id: 'crossfit', name: 'Crossfit', icon: 'flash', color: '#FF9500' },
  ];

  const getIconColor = (tracker) => {
    return tracker.color || '#FF3B30';
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <PerformanceDashboard trackers={trackers} viewMode={viewMode} selectedDate={selectedDate} />

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Performance</Text>
            <Text style={styles.subtitle}>
              {trackers.length} exercice{trackers.length > 1 ? 's' : ''} suivi
              {trackers.length > 1 ? 's' : ''}
            </Text>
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
            <Ionicons name="trophy-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={styles.emptyText}>Aucun exercice suivi</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => setShowModal(true)}>
              <Text style={styles.emptyButtonText}>Ajouter un exercice</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.trackersContainer}>
            {trackers.map((tracker) => {
              const progress = getProgressPercentage(tracker);
              const progressColor = getProgressColor(progress);
              const pType = perfTypes.find((t) => t.id === tracker.type) || perfTypes[0];
              const isExpanded = expandedTrackerId === tracker.id;
              const iconColor = getIconColor(tracker);
              const quickOptions = getQuickAddOptions(tracker);

              return (
                <View key={tracker.id} style={styles.trackerContainer}>
                  <TouchableOpacity
                    style={[
                      styles.widget,
                      isExpanded && styles.widgetExpanded,
                      { borderLeftColor: tracker.color || pType.color },
                    ]}
                    onPress={() => toggleTracker(tracker.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.typeIconContainer}>
                      <View style={[styles.typeIcon, { backgroundColor: iconColor }]}>
                        <Ionicons name={tracker.icon || pType.icon} size={16} color="#FFFFFF" />
                      </View>
                    </View>
                    <View style={styles.trackerContent}>
                      <View style={styles.trackerHeader}>
                        <View style={styles.trackerTitleContainer}>
                          <Text style={styles.trackerName} numberOfLines={1}>
                            {tracker.name}
                          </Text>
                          <Text style={styles.trackerType}>{pType.name}</Text>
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
                      <View style={styles.progressSection}>
                        <View style={styles.progressStats}>
                          <Text style={styles.currentValue}>
                            {tracker.currentValue}
                            <Text style={{ fontSize: 12 }}>{tracker.unit}</Text>
                          </Text>
                          {tracker.target > 0 && (
                            <Text style={styles.targetValue}>
                              / {tracker.target}
                              {tracker.unit}
                            </Text>
                          )}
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
                      <View style={styles.quickActions}>
                        <Text style={styles.sectionLabel}>AJOUT RAPIDE ({tracker.unit})</Text>
                        <View style={styles.actionRowContainer}>
                          <View style={styles.quickButtonsSection}>
                            {quickOptions.map((amount) => (
                              <TouchableOpacity
                                key={amount}
                                style={styles.quickButton}
                                onPress={() => handleQuickAdd(tracker.id, amount)}
                              >
                                <Text style={styles.quickButtonText}>+{amount}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>

                          <View style={styles.customInputContainerCompact}>
                            <TextInput
                              style={styles.customTextInputCompact}
                              placeholder="Qte"
                              placeholderTextColor="rgba(255,255,255,0.4)"
                              keyboardType="numeric"
                              value={customAmount}
                              onChangeText={setCustomAmount}
                            />
                            <TouchableOpacity
                              style={styles.customAddButtonCompact}
                              onPress={() => handleCustomEntry(tracker.id)}
                            >
                              <Ionicons name="arrow-up-circle-sharp" size={24} color="white" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                      <View style={styles.managementActions}>
                        <TouchableOpacity
                          style={styles.editButton}
                          onPress={() => handleEdit(tracker)}
                        >
                          <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.editButtonText}>Modifier</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.deleteButton}
                          onPress={() => handleDelete(tracker)}
                        >
                          <Ionicons name="trash-outline" size={16} color="#FF453A" />
                          <Text style={styles.deleteButtonText}>Supprimer</Text>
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
      <PerformanceModal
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
  sectionLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickActions: { marginBottom: 16 },
  actionRowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  quickButtonsSection: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flexShrink: 1 },
  quickButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
  },
  quickButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  customInputContainerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    overflow: 'hidden',
    height: 38,
    flex: 1,
  },
  customTextInputCompact: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: 'white',
    fontSize: 14,
    backgroundColor: 'transparent',
    height: '100%',
  },
  customAddButtonCompact: {
    paddingRight: 10,
    paddingLeft: 4,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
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
});
