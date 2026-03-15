/* ========================= src/components/stats/ReviewsTrackerView.js ========================= */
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
import ReviewsDashboard from './ReviewsDashboard';
import ReviewsModal from './ReviewsModal';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function ReviewsTrackerView({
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
  const [customNote, setCustomNote] = useState('');

  const toggleTracker = (id) => {
    if (expandedTrackerId === id) {
      setCustomNote('');
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedTrackerId(expandedTrackerId === id ? null : id);
  };

  const handleQuickRate = (trackerId, rating) => {
    onAddEntry(trackerId, { value: rating, date: selectedDate.toISOString() });
  };

  const handleCustomEntry = (trackerId) => {
    const rating = Number(customNote);
    if (isNaN(rating) || rating < 0 || rating > 5) {
      Alert.alert('Erreur', 'La note doit être comprise entre 0 et 5.');
      return;
    }
    onAddEntry(trackerId, { value: rating, date: selectedDate.toISOString() });
    setCustomNote('');
  };

  const handleEdit = (tracker) => {
    setEditingTracker(tracker);
    setShowModal(true);
  };

  const handleDelete = (tracker) => {
    Alert.alert(
      tracker.isAuto ? 'Masquer' : 'Supprimer',
      `Retirer "${tracker.name}" de la liste ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Retirer', style: 'destructive', onPress: () => onDeleteTracker(tracker.id) },
      ]
    );
  };

  const handleAddTrackerWrapper = (trackerData) => {
    if (editingTracker) onUpdateTracker(editingTracker.id, trackerData);
    else onAddTracker(trackerData);
    setShowModal(false);
    setEditingTracker(null);
  };

  // Calcul pourcentage (5 étoiles = 100%)
  const getProgressPercentage = (val) => Math.min((Number(val) / 5) * 100, 100);

  const getProgressColor = (val) => {
    if (val >= 4.5) return '#32ADE6'; // Excellent (Bleu)
    if (val >= 4.0) return '#34C759'; // Très bien (Vert)
    if (val >= 3.0) return '#FFD60A'; // Correct (Jaune)
    return '#FF3B30'; // Mauvais (Rouge)
  };

  const reviewTypes = [
    { id: 'session', name: 'Séance', icon: 'calendar', color: '#32ADE6' },
    { id: 'club', name: 'Club', icon: 'business', color: '#34C759' },
    { id: 'coach', name: 'Coach', icon: 'person', color: '#FF9F0A' },
    { id: 'offer', name: 'Offre', icon: 'pricetag', color: '#AF52DE' },
  ];

  const getIconColor = (tracker) => tracker.color || '#32ADE6';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* DASHBOARD GRAPHIQUE EN HAUT */}
        <ReviewsDashboard trackers={trackers} viewMode={viewMode} selectedDate={selectedDate} />

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Avis & Notes</Text>
            <Text style={styles.subtitle}>{trackers.length} catégories suivies</Text>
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
            <Ionicons name="star-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={styles.emptyText}>Aucun suivi configuré</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => setShowModal(true)}>
              <Text style={styles.emptyButtonText}>Ajouter un suivi</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.trackersContainer}>
            {trackers.map((tracker) => {
              const progress = getProgressPercentage(tracker.currentValue);
              const progressColor = getProgressColor(tracker.currentValue);
              const rType = reviewTypes.find((t) => t.id === tracker.type) || reviewTypes[0];
              const isExpanded = expandedTrackerId === tracker.id;
              const iconColor = getIconColor(tracker);

              return (
                <View key={tracker.id} style={styles.trackerContainer}>
                  {/* WIDGET PRINCIPAL (ACCORDÉON) */}
                  <TouchableOpacity
                    style={[
                      styles.widget,
                      isExpanded && styles.widgetExpanded,
                      { borderLeftColor: tracker.color || rType.color },
                    ]}
                    onPress={() => toggleTracker(tracker.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.typeIconContainer}>
                      <View style={[styles.typeIcon, { backgroundColor: iconColor }]}>
                        {tracker.isAuto ? (
                          <Ionicons name="sync" size={14} color="#FFF" />
                        ) : (
                          <Ionicons name={tracker.icon || rType.icon} size={16} color="#FFFFFF" />
                        )}
                      </View>
                    </View>
                    <View style={styles.trackerContent}>
                      <View style={styles.trackerHeader}>
                        <View style={styles.trackerTitleContainer}>
                          <Text style={styles.trackerName} numberOfLines={1}>
                            {tracker.name}
                          </Text>
                          <Text style={styles.trackerType}>
                            {tracker.isAuto ? 'SYNC AUTO • ' : ''}
                            {rType.name}
                          </Text>
                        </View>
                        <View style={styles.headerRight}>
                          <Text style={[styles.progressPercent, { color: progressColor }]}>
                            {Number(tracker.currentValue).toFixed(1)}/5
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

                  {/* DÉTAIL DÉPLIÉ */}
                  {isExpanded && (
                    <View style={styles.detail}>
                      {tracker.isAuto ? (
                        <View style={styles.autoInfo}>
                          <Ionicons
                            name="information-circle"
                            size={18}
                            color="rgba(255,255,255,0.5)"
                          />
                          <Text style={styles.autoInfoText}>
                            Cette note est synchronisée automatiquement avec les retours élèves.
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.quickActions}>
                          <Text style={styles.sectionLabel}>SIMULATION / AJOUT RAPIDE</Text>
                          <View style={styles.actionRowContainer}>
                            <View style={styles.quickButtonsSection}>
                              <TouchableOpacity
                                style={styles.quickButton}
                                onPress={() => handleQuickRate(tracker.id, 5)}
                              >
                                <Text style={styles.quickButtonText}>5★</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.quickButton}
                                onPress={() => handleQuickRate(tracker.id, 4)}
                              >
                                <Text style={styles.quickButtonText}>4★</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.quickButton}
                                onPress={() => handleQuickRate(tracker.id, 1)}
                              >
                                <Text style={styles.quickButtonText}>1★</Text>
                              </TouchableOpacity>
                            </View>
                            <View style={styles.customInputContainerCompact}>
                              <TextInput
                                style={styles.customTextInputCompact}
                                placeholder="0-5"
                                placeholderTextColor="rgba(255,255,255,0.4)"
                                keyboardType="numeric"
                                value={customNote}
                                onChangeText={setCustomNote}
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
                      )}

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
                          <Ionicons
                            name={tracker.isAuto ? 'eye-off-outline' : 'trash-outline'}
                            size={16}
                            color="#FF453A"
                          />
                          <Text style={styles.deleteButtonText}>
                            {tracker.isAuto ? 'Masquer' : 'Supprimer'}
                          </Text>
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
      <ReviewsModal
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
    marginBottom: 12,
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
