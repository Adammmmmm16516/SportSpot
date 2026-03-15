/* ========================= src/components/stats/PerformanceModal.js ========================= */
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

export default function PerformanceModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newPerfTracker, setNewPerfTracker] = useState({
    name: '',
    type: 'strength', // Default
    category: 'bench',
    target: '',
    unit: 'kg',
    color: '#FF3B30',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // TYPES D'ACTIVITÉS SPORTIVES
  const activityTypes = useMemo(
    () => [
      { id: 'strength', name: 'Force/Muscu', icon: 'barbell', color: '#FF3B30' },
      { id: 'cardio', name: 'Cardio', icon: 'bicycle', color: '#007AFF' },
      { id: 'bodyweight', name: 'Poids Corps', icon: 'body', color: '#34C759' },
      { id: 'crossfit', name: 'Crossfit', icon: 'flash', color: '#FF9500' },
    ],
    []
  );

  // EXERCICES (Sous-catégories)
  const categories = useMemo(
    () => ({
      strength: [
        { id: 'bench', name: 'Développé Couché', icon: 'fitness', color: '#FF3B30' },
        { id: 'squat', name: 'Squat', icon: 'accessibility', color: '#FF9500' },
        { id: 'deadlift', name: 'Soulevé de Terre', icon: 'construct', color: '#AF52DE' },
        { id: 'press', name: 'Militaire/Épaules', icon: 'arrow-up', color: '#5856D6' },
      ],
      cardio: [
        { id: 'running', name: 'Course', icon: 'walk', color: '#007AFF' },
        { id: 'cycling', name: 'Vélo', icon: 'bicycle', color: '#5AC8FA' },
        { id: 'rowing', name: 'Rameur', icon: 'boat', color: '#32ADE6' },
        { id: 'swimming', name: 'Natation', icon: 'water', color: '#00C7BE' },
      ],
      bodyweight: [
        { id: 'pullups', name: 'Tractions', icon: 'arrow-up-circle', color: '#34C759' },
        { id: 'pushups', name: 'Pompes', icon: 'arrow-down-circle', color: '#30D158' },
        { id: 'dips', name: 'Dips', icon: 'pause', color: '#28CD41' },
      ],
      crossfit: [
        { id: 'wod', name: 'WOD (Temps)', icon: 'timer', color: '#FF9500' },
        { id: 'amrap', name: 'AMRAP (Tours)', icon: 'refresh', color: '#FFCC00' },
        { id: 'emom', name: 'EMOM', icon: 'stopwatch', color: '#FF3B30' },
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

  // Détermine l'unité par défaut selon le type
  useEffect(() => {
    if (newPerfTracker.type === 'strength') setNewPerfTracker((p) => ({ ...p, unit: 'kg' }));
    else if (newPerfTracker.type === 'cardio') setNewPerfTracker((p) => ({ ...p, unit: 'km' }));
    else if (newPerfTracker.type === 'bodyweight')
      setNewPerfTracker((p) => ({ ...p, unit: 'reps' }));
    else if (newPerfTracker.type === 'crossfit') setNewPerfTracker((p) => ({ ...p, unit: 'min' }));
  }, [newPerfTracker.type]);

  useEffect(() => {
    if (visible) {
      if (editingTracker) {
        setNewPerfTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'strength',
          category: editingTracker.category || 'bench',
          target: editingTracker.target?.toString() || '',
          unit: editingTracker.unit || 'kg',
          color: editingTracker.color || '#FF3B30',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewPerfTracker({
          name: '',
          type: 'strength',
          category: 'bench',
          target: '',
          unit: 'kg',
          color: '#FF3B30',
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
    if (!newPerfTracker.name.trim()) return;

    const currentList = categories[newPerfTracker.type];
    const selectedCat = currentList.find((c) => c.id === newPerfTracker.category) || currentList[0];

    let endDate = null;
    if (newPerfTracker.duration !== 'infinite') {
      const d = new Date();
      if (newPerfTracker.duration === '1month') d.setMonth(d.getMonth() + 1);
      if (newPerfTracker.duration === '3months') d.setMonth(d.getMonth() + 3);
      if (newPerfTracker.duration === '1year') d.setFullYear(d.getFullYear() + 1);
      endDate = d.toISOString();
    }

    const tracker = {
      ...newPerfTracker,
      target: parseFloat(newPerfTracker.target) || 0,
      icon: selectedCat.icon,
      endDate: endDate,
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  const currentCategories = categories[newPerfTracker.type] || [];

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
                  {editingTracker ? 'Modifier' : 'Nouveau Suivi'}
                </Text>
                <Text style={styles.modalSubtitle}>Performance Sportive</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nom de l'exercice</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Ex: Développé Couché, 10km Run..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newPerfTracker.name}
                  onChangeText={(t) => setNewPerfTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              {/* SCROLL HORIZONTAL TYPE */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Type d'activité</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {activityTypes.map((act) => (
                    <TouchableOpacity
                      key={act.id}
                      style={[
                        styles.chipButton,
                        newPerfTracker.type === act.id && styles.chipButtonSelected,
                        { borderColor: act.color },
                      ]}
                      onPress={() =>
                        setNewPerfTracker((p) => ({
                          ...p,
                          type: act.id,
                          color: act.color,
                          category: categories[act.id][0].id,
                        }))
                      }
                    >
                      <Ionicons
                        name={act.icon}
                        size={18}
                        color={newPerfTracker.type === act.id ? '#FFF' : act.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newPerfTracker.type === act.id && styles.chipTextSelected,
                        ]}
                      >
                        {act.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* SCROLL HORIZONTAL CATEGORIE */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Exercice / Catégorie</Text>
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
                        newPerfTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewPerfTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newPerfTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newPerfTracker.category === cat.id && styles.chipTextSelected,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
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
                        newPerfTracker.duration === d.id && styles.durationButtonSelected,
                      ]}
                      onPress={() => setNewPerfTracker((prev) => ({ ...prev, duration: d.id }))}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          newPerfTracker.duration === d.id && styles.durationTextSelected,
                        ]}
                      >
                        {d.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Objectif / Record Visé ({newPerfTracker.unit})
                </Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newPerfTracker.target}
                    onChangeText={(t) => setNewPerfTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>{newPerfTracker.unit}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newPerfTracker.color },
                  !newPerfTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newPerfTracker.name.trim()}
              >
                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                <Text style={styles.addButtonText}>{editingTracker ? 'Modifier' : 'Créer'}</Text>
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
