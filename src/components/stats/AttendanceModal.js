/* ========================= src/components/stats/AttendanceModal.js ========================= */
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

export default function AttendanceModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newAttendanceTracker, setNewAttendanceTracker] = useState({
    name: '',
    type: 'presence', // Default
    category: 'class_group',
    target: '',
    unit: 'x',
    color: '#34C759',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // TYPES D'ASSIDUITÉ
  const attendanceTypes = useMemo(
    () => [
      { id: 'presence', name: 'Présence', icon: 'people', color: '#34C759' },
      { id: 'absence', name: 'Absence', icon: 'close-circle', color: '#FF3B30' },
      { id: 'lateness', name: 'Retard', icon: 'time', color: '#FF9F0A' },
    ],
    []
  );

  // CATÉGORIES
  const categories = useMemo(
    () => ({
      presence: [
        { id: 'class_group', name: 'Cours Collectif', icon: 'people', color: '#34C759' },
        { id: 'gym_floor', name: 'Plateau / Accès', icon: 'fitness', color: '#30D158' },
        { id: 'event', name: 'Événement', icon: 'calendar', color: '#32ADE6' },
      ],
      absence: [
        { id: 'unjustified', name: 'Non Justifiée', icon: 'alert-circle', color: '#FF3B30' },
        { id: 'sick', name: 'Maladie/Blessure', icon: 'medkit', color: '#BF5AF2' },
        { id: 'work', name: 'Travail/Études', icon: 'briefcase', color: '#FF9500' },
      ],
      lateness: [
        { id: 'small_late', name: 'Retard < 10min', icon: 'watch', color: '#FF9F0A' },
        { id: 'big_late', name: 'Retard > 15min', icon: 'alarm', color: '#FF453A' },
        { id: 'forgot', name: 'Oubli Badge/Affaires', icon: 'help-circle', color: '#8E8E93' },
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

  useEffect(() => {
    if (visible) {
      if (editingTracker) {
        setNewAttendanceTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'presence',
          category: editingTracker.category || 'class_group',
          target: editingTracker.target?.toString() || '',
          unit: editingTracker.unit || 'x',
          color: editingTracker.color || '#34C759',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewAttendanceTracker({
          name: '',
          type: 'presence',
          category: 'class_group',
          target: '',
          unit: 'x',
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
    if (!newAttendanceTracker.name.trim()) return;

    const currentList = categories[newAttendanceTracker.type];
    const selectedCat =
      currentList.find((c) => c.id === newAttendanceTracker.category) || currentList[0];

    let endDate = null;
    if (newAttendanceTracker.duration !== 'infinite') {
      const d = new Date();
      if (newAttendanceTracker.duration === '1month') d.setMonth(d.getMonth() + 1);
      if (newAttendanceTracker.duration === '3months') d.setMonth(d.getMonth() + 3);
      if (newAttendanceTracker.duration === '1year') d.setFullYear(d.getFullYear() + 1);
      endDate = d.toISOString();
    }

    const tracker = {
      ...newAttendanceTracker,
      target: parseInt(newAttendanceTracker.target) || 0,
      icon: selectedCat.icon,
      endDate: endDate,
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  const currentCategories = categories[newAttendanceTracker.type] || [];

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
                <Text style={styles.modalSubtitle}>Assiduité & Présence</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Titre du suivi</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Ex: Absences Groupe A, Retards Staff..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newAttendanceTracker.name}
                  onChangeText={(t) => setNewAttendanceTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              {/* SCROLL HORIZONTAL TYPE */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Type de suivi</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {attendanceTypes.map((act) => (
                    <TouchableOpacity
                      key={act.id}
                      style={[
                        styles.chipButton,
                        newAttendanceTracker.type === act.id && styles.chipButtonSelected,
                        { borderColor: act.color },
                      ]}
                      onPress={() =>
                        setNewAttendanceTracker((p) => ({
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
                        color={newAttendanceTracker.type === act.id ? '#FFF' : act.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newAttendanceTracker.type === act.id && styles.chipTextSelected,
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
                <Text style={styles.inputLabel}>Motif / Catégorie</Text>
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
                        newAttendanceTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewAttendanceTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newAttendanceTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newAttendanceTracker.category === cat.id && styles.chipTextSelected,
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
                        newAttendanceTracker.duration === d.id && styles.durationButtonSelected,
                      ]}
                      onPress={() =>
                        setNewAttendanceTracker((prev) => ({ ...prev, duration: d.id }))
                      }
                    >
                      <Text
                        style={[
                          styles.durationText,
                          newAttendanceTracker.duration === d.id && styles.durationTextSelected,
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
                  Cible / Limite (
                  {newAttendanceTracker.type === 'absence' ? 'Max autorisé' : 'Objectif'})
                </Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newAttendanceTracker.target}
                    onChangeText={(t) => setNewAttendanceTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>{newAttendanceTracker.unit}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newAttendanceTracker.color },
                  !newAttendanceTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newAttendanceTracker.name.trim()}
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
