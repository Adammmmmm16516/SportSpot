/* ========================= src/components/stats/MerchTrackerView.js ========================= */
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
import MerchDashboard from './MerchDashboard';
import MerchModal from './MerchModal';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

export default function MerchTrackerView({
  trackers = [],
  onAddTracker,
  onDeleteTracker,
  onAddEntry,
  onUpdateTracker,
  viewMode,
  selectedDate,
  merchCatalog = [],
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

  const getQuickAddOptions = (tracker) => {
    if (tracker.isAuto) return [];
    const { type } = tracker;
    if (type === 'clothing') return [20, 30, 50];
    if (type === 'supplements') return [30, 50, 70];
    return [10, 20, 50];
  };

  const handleQuickAdd = (trackerId, value) => {
    onAddEntry(trackerId, { value, date: selectedDate.toISOString() });
  };
  const handleCustomEntry = (trackerId) => {
    const amount = Number(customAmount);
    if (isNaN(amount) || amount <= 0) return;
    onAddEntry(trackerId, { value: amount, date: selectedDate.toISOString() });
    setCustomAmount('');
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

  const getProgressPercentage = (tracker) => {
    if (!tracker.target) return 0;
    return Math.min((tracker.currentValue / tracker.target) * 100, 100);
  };
  const getProgressColor = (progress) => (progress >= 100 ? '#34C759' : '#AF52DE');
  const merchTypes = [
    { id: 'clothing', name: 'Textile', icon: 'shirt', color: '#AF52DE' },
    { id: 'supplements', name: 'Nutri', icon: 'nutrition', color: '#32ADE6' },
    { id: 'accessories', name: 'Access.', icon: 'watch', color: '#FF9F0A' },
    { id: 'digital', name: 'Digital', icon: 'cloud-download', color: '#34C759' },
  ];
  const getIconColor = (tracker) => tracker.color || '#AF52DE';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* PASSAGE DU CATALOGUE AU DASHBOARD */}
        <MerchDashboard
          trackers={trackers}
          viewMode={viewMode}
          selectedDate={selectedDate}
          merchCatalog={merchCatalog}
        />

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Boutique</Text>
            <Text style={styles.subtitle}>
              {trackers.length} produit{trackers.length > 1 ? 's' : ''} suivi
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
            <Ionicons name="cart-outline" size={64} color="rgba(255,255,255,0.3)" />
            <Text style={styles.emptyText}>Aucun produit en suivi</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => setShowModal(true)}>
              <Text style={styles.emptyButtonText}>Ajouter un article</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.trackersContainer}>
            {trackers.map((tracker) => {
              const progress = getProgressPercentage(tracker);
              const progressColor = getProgressColor(progress);
              const mType = merchTypes.find((t) => t.id === tracker.type) || merchTypes[0];
              const isExpanded = expandedTrackerId === tracker.id;
              const iconColor = getIconColor(tracker);
              const quickOptions = getQuickAddOptions(tracker);
              return (
                <View key={tracker.id} style={styles.trackerContainer}>
                  <TouchableOpacity
                    style={[
                      styles.widget,
                      isExpanded && styles.widgetExpanded,
                      { borderLeftColor: tracker.color || mType.color },
                    ]}
                    onPress={() => toggleTracker(tracker.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.typeIconContainer}>
                      <View style={[styles.typeIcon, { backgroundColor: iconColor }]}>
                        {tracker.isAuto ? (
                          <Ionicons name="sync" size={14} color="#FFF" />
                        ) : (
                          <Ionicons name={tracker.icon || mType.icon} size={16} color="#FFFFFF" />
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
                            {mType.name}
                          </Text>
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
                          <Text style={styles.currentValue}>{tracker.currentValue}€</Text>
                          {tracker.target > 0 && (
                            <Text style={styles.targetValue}>/ {tracker.target}€</Text>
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
                      {tracker.isAuto ? (
                        <View style={styles.autoInfo}>
                          <Ionicons
                            name="information-circle"
                            size={18}
                            color="rgba(255,255,255,0.5)"
                          />
                          <Text style={styles.autoInfoText}>
                            Stock: {tracker.currentStock} unités • Ventes: {tracker.quantitySold}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.quickActions}>
                          <Text style={styles.sectionLabel}>VENTE RAPIDE (€)</Text>
                          <View style={styles.actionRowContainer}>
                            <View style={styles.quickButtonsSection}>
                              {quickOptions.map((amount) => (
                                <TouchableOpacity
                                  key={amount}
                                  style={styles.quickButton}
                                  onPress={() => handleQuickAdd(tracker.id, amount)}
                                >
                                  <Text style={styles.quickButtonText}>+{amount}€</Text>
                                </TouchableOpacity>
                              ))}
                            </View>
                            <View style={styles.customInputContainerCompact}>
                              <TextInput
                                style={styles.customTextInputCompact}
                                placeholder="Prix"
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
                      )}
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
      <MerchModal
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
