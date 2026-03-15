/* ========================= src/components/stats/RevenueModal.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

export default function RevenueModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newRevenueTracker, setNewRevenueTracker] = useState({
    name: '',
    type: 'memberships',
    category: 'monthly',
    target: '',
    unit: '€',
    color: '#34C759',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // SOURCES
  const revenueSources = useMemo(
    () => [
      { id: 'memberships', name: 'Abonnements', icon: 'card', color: '#34C759' },
      { id: 'merch', name: 'Merch/Vente', icon: 'shirt', color: '#AF52DE' },
      { id: 'coaching', name: 'Coaching', icon: 'fitness', color: '#FF9F0A' },
      { id: 'supplements', name: 'Compléments', icon: 'nutrition', color: '#32ADE6' },
    ],
    []
  );

  // CATEGORIES
  const categories = useMemo(
    () => ({
      memberships: [
        { id: 'monthly', name: 'Mensuel', icon: 'calendar', color: '#34C759' },
        { id: 'yearly', name: 'Annuel', icon: 'ribbon', color: '#30D158' },
        { id: 'daypass', name: 'Séance/DayPass', icon: 'ticket', color: '#8E8E93' },
      ],
      merch: [
        { id: 'clothing', name: 'Vêtements', icon: 'shirt', color: '#AF52DE' },
        { id: 'accessories', name: 'Accessoires', icon: 'watch', color: '#BF5AF2' },
        { id: 'equipment', name: 'Équipement', icon: 'barbell', color: '#FF375F' },
      ],
      coaching: [
        { id: 'pt_session', name: 'Séance Privée', icon: 'person', color: '#FF9F0A' },
        { id: 'program', name: 'Programme', icon: 'document-text', color: '#FFD60A' },
        { id: 'group_class', name: 'Cours Collectif', icon: 'people', color: '#FF453A' },
      ],
      supplements: [
        { id: 'whey', name: 'Whey/Protein', icon: 'water', color: '#32ADE6' },
        { id: 'preworkout', name: 'Pre-Workout', icon: 'flash', color: '#5AC8FA' },
        { id: 'snacks', name: 'Snacks/Barres', icon: 'cafe', color: '#64D2FF' },
      ],
    }),
    []
  );

  const durations = useMemo(
    () => [
      { id: 'infinite', name: 'Toujours', icon: 'infinite' },
      { id: '1month', name: '1 Mois', icon: 'calendar' },
      { id: '3months', name: '3 Mois', icon: 'calendar-number' },
      { id: '1year', name: '1 An', icon: 'calendar-sharp' },
    ],
    []
  );

  const periods = useMemo(
    () => [
      { id: 'daily', n: 'Quotidien', i: 'today' },
      { id: 'weekly', n: 'Hebdo', i: 'calendar' },
      { id: 'monthly', n: 'Mensuel', i: 'calendar-outline' },
      { id: 'yearly', n: 'Annuel', i: 'business' },
    ],
    []
  );

  useEffect(() => {
    if (visible) {
      if (editingTracker) {
        setNewRevenueTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'memberships',
          category: editingTracker.category || 'monthly',
          target: editingTracker.target?.toString() || '',
          unit: editingTracker.unit || '€',
          color: editingTracker.color || '#34C759',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewRevenueTracker({
          name: '',
          type: 'memberships',
          category: 'monthly',
          target: '',
          unit: '€',
          color: '#34C759',
          period: 'monthly',
          duration: 'infinite',
        });
      }
      Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 300, duration: 300, useNativeDriver: true }).start();
    }
  }, [visible, editingTracker]);

  const handleAdd = () => {
    if (!newRevenueTracker.name.trim()) return;

    // Si c'est un tracker auto, on préserve son flag isAuto
    const isAuto = editingTracker?.isAuto || false;

    const currentList = categories[newRevenueTracker.type] || [];
    const selectedCat = currentList.find((c) => c.id === newRevenueTracker.category) ||
      currentList[0] || { icon: 'card' };

    let endDate = null;
    if (newRevenueTracker.duration !== 'infinite') {
      const d = new Date();
      if (newRevenueTracker.duration === '1month') d.setMonth(d.getMonth() + 1);
      if (newRevenueTracker.duration === '3months') d.setMonth(d.getMonth() + 3);
      if (newRevenueTracker.duration === '1year') d.setFullYear(d.getFullYear() + 1);
      endDate = d.toISOString();
    }

    const tracker = {
      ...newRevenueTracker,
      target: parseInt(newRevenueTracker.target) || 0,
      icon: selectedCat.icon,
      endDate: endDate,
      // On préserve les données existantes (valeur, historique) si on édite
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      isAuto: isAuto,
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  // Récupération dynamique de la liste des sous-catégories selon le type sélectionné
  const currentCategories = categories[newRevenueTracker.type] || [];

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalContainer}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.modalOverlay} />
        </TouchableWithoutFeedback>

        <Animated.View style={[styles.modalContent, { transform: [{ translateY: slideAnim }] }]}>
          <BlurView intensity={90} tint="dark" style={styles.modalBlur}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {editingTracker ? 'Modifier' : 'Nouveau Flux'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {editingTracker?.isAuto ? 'Tracker Automatique (Éditable)' : 'Revenus & Ventes'}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nom du flux</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Ex: Vente T-Shirts, Abo Premium..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newRevenueTracker.name}
                  onChangeText={(t) => setNewRevenueTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Source de Revenu</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {revenueSources.map((flux) => (
                    <TouchableOpacity
                      key={flux.id}
                      style={[
                        styles.chipButton,
                        newRevenueTracker.type === flux.id && styles.chipButtonSelected,
                        { borderColor: flux.color },
                      ]}
                      onPress={() =>
                        setNewRevenueTracker((p) => ({
                          ...p,
                          type: flux.id,
                          color: flux.color,
                          category: categories[flux.id]?.[0]?.id,
                        }))
                      }
                    >
                      <Ionicons
                        name={flux.icon}
                        size={18}
                        color={newRevenueTracker.type === flux.id ? '#FFF' : flux.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newRevenueTracker.type === flux.id && styles.chipTextSelected,
                        ]}
                      >
                        {flux.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Sous-catégorie</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {currentCategories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.chipButton,
                        newRevenueTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewRevenueTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newRevenueTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newRevenueTracker.category === cat.id && styles.chipTextSelected,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Périodicité (Vue)</Text>
                <View style={styles.periodGrid}>
                  <View style={styles.periodRow}>
                    {periods.slice(0, 2).map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.periodButton,
                          newRevenueTracker.period === p.id && styles.periodButtonSelected,
                        ]}
                        onPress={() => setNewRevenueTracker((prev) => ({ ...prev, period: p.id }))}
                      >
                        <Ionicons
                          name={p.i}
                          size={16}
                          color={
                            newRevenueTracker.period === p.id ? '#FFFFFF' : 'rgba(255,255,255,0.7)'
                          }
                        />
                        <Text
                          style={[
                            styles.periodText,
                            newRevenueTracker.period === p.id && styles.periodTextSelected,
                          ]}
                        >
                          {p.n}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={styles.periodRow}>
                    {periods.slice(2, 4).map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.periodButton,
                          newRevenueTracker.period === p.id && styles.periodButtonSelected,
                        ]}
                        onPress={() => setNewRevenueTracker((prev) => ({ ...prev, period: p.id }))}
                      >
                        <Ionicons
                          name={p.i}
                          size={16}
                          color={
                            newRevenueTracker.period === p.id ? '#FFFFFF' : 'rgba(255,255,255,0.7)'
                          }
                        />
                        <Text
                          style={[
                            styles.periodText,
                            newRevenueTracker.period === p.id && styles.periodTextSelected,
                          ]}
                        >
                          {p.n}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Durée de suivi</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {durations.map((d) => (
                    <TouchableOpacity
                      key={d.id}
                      style={[
                        styles.durationButton,
                        newRevenueTracker.duration === d.id && styles.durationButtonSelected,
                      ]}
                      onPress={() => setNewRevenueTracker((prev) => ({ ...prev, duration: d.id }))}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          newRevenueTracker.duration === d.id && styles.durationTextSelected,
                        ]}
                      >
                        {d.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Objectif Revenu (Mensuel)</Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newRevenueTracker.target}
                    onChangeText={(t) => setNewRevenueTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>{newRevenueTracker.unit}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newRevenueTracker.color },
                  !newRevenueTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newRevenueTracker.name.trim()}
              >
                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                <Text style={styles.addButtonText}>{editingTracker ? 'Enregistrer' : 'Créer'}</Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalContent: {
    height: '85%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
  },
  modalBlur: { flex: 1, paddingTop: 30 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  modalTitle: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  modalSubtitle: { fontSize: 16, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  closeButton: { padding: 4 },
  modalBody: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  modalFooter: { padding: 24, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  inputGroup: { marginBottom: 28 },
  inputLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginBottom: 12 },
  textInput: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 18,
    color: '#FFFFFF',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },

  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
  },
  chipButtonSelected: { backgroundColor: 'rgba(255,255,255,0.15)' },
  chipText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '500' },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '600' },

  periodGrid: { gap: 8 },
  periodRow: { flexDirection: 'row', gap: 8 },
  periodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    minHeight: 44,
  },
  periodButtonSelected: {
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    borderColor: 'rgba(52, 199, 89, 0.5)',
  },
  periodText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '500' },
  periodTextSelected: { color: '#FFFFFF', fontWeight: '600' },

  durationButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  durationButtonSelected: { backgroundColor: '#34C759', borderColor: '#34C759' },
  durationText: { color: 'rgba(255,255,255,0.6)', fontWeight: '600' },
  durationTextSelected: { color: '#FFFFFF', fontWeight: '700' },

  targetContainer: { flexDirection: 'row', alignItems: 'center' },
  targetInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 18,
    color: '#FFFFFF',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    marginRight: 12,
  },
  unitBadge: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
  },
  unitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.5)',
    borderRadius: 16,
    padding: 18,
  },
  addButtonDisabled: { opacity: 0.5 },
  addButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
