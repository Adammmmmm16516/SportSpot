/* ========================= src/components/stats/MerchModal.js ========================= */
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

export default function MerchModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newMerchTracker, setNewMerchTracker] = useState({
    name: '',
    type: 'clothing', // Default
    category: 'tshirt',
    target: '',
    unit: '€',
    color: '#AF52DE',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // TYPES DE PRODUITS
  const merchTypes = useMemo(
    () => [
      { id: 'clothing', name: 'Textile', icon: 'shirt', color: '#AF52DE' },
      { id: 'supplements', name: 'Nutrition', icon: 'nutrition', color: '#32ADE6' },
      { id: 'accessories', name: 'Accessoires', icon: 'watch', color: '#FF9F0A' },
      { id: 'digital', name: 'Digital', icon: 'cloud-download', color: '#34C759' },
    ],
    []
  );

  // SOUS-CATEGORIES
  const categories = useMemo(
    () => ({
      clothing: [
        { id: 'tshirt', name: 'T-Shirt', icon: 'shirt', color: '#AF52DE' },
        { id: 'hoodie', name: 'Hoodie/Sweat', icon: 'snow', color: '#BF5AF2' },
        { id: 'short', name: 'Short/Legging', icon: 'cut', color: '#D989FF' },
      ],
      supplements: [
        { id: 'whey', name: 'Whey Protein', icon: 'water', color: '#32ADE6' },
        { id: 'preworkout', name: 'Pre-Workout', icon: 'flash', color: '#5AC8FA' },
        { id: 'creatine', name: 'Créatine', icon: 'cube', color: '#64D2FF' },
      ],
      accessories: [
        { id: 'belt', name: 'Ceinture', icon: 'radio-button-off', color: '#FF9F0A' },
        { id: 'straps', name: 'Sangles/Wrist', icon: 'link', color: '#FFD60A' },
        { id: 'bottle', name: 'Gourde/Shaker', icon: 'flask', color: '#FFCC00' },
      ],
      digital: [
        { id: 'program', name: 'Programme PDF', icon: 'document-text', color: '#34C759' },
        { id: 'video', name: 'Cours Vidéo', icon: 'videocam', color: '#30D158' },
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
        setNewMerchTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'clothing',
          category: editingTracker.category || 'tshirt',
          target: editingTracker.target?.toString() || '',
          unit: editingTracker.unit || '€',
          color: editingTracker.color || '#AF52DE',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewMerchTracker({
          name: '',
          type: 'clothing',
          category: 'tshirt',
          target: '',
          unit: '€',
          color: '#AF52DE',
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
    if (!newMerchTracker.name.trim()) return;

    // Si tracker auto, on garde isAuto
    const isAuto = editingTracker?.isAuto || false;

    const currentList = categories[newMerchTracker.type] || [];
    const selectedCat = currentList.find((c) => c.id === newMerchTracker.category) ||
      currentList[0] || { icon: 'card' };

    let endDate = null;
    if (newMerchTracker.duration !== 'infinite') {
      const d = new Date();
      if (newMerchTracker.duration === '1month') d.setMonth(d.getMonth() + 1);
      if (newMerchTracker.duration === '3months') d.setMonth(d.getMonth() + 3);
      if (newMerchTracker.duration === '1year') d.setFullYear(d.getFullYear() + 1);
      endDate = d.toISOString();
    }

    const tracker = {
      ...newMerchTracker,
      target: parseInt(newMerchTracker.target) || 0,
      icon: selectedCat.icon,
      endDate: endDate,
      // On préserve les données existantes si on édite
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      isAuto: isAuto,
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  const currentCategories = categories[newMerchTracker.type] || [];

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
                  {editingTracker ? 'Modifier' : 'Nouveau Produit'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {editingTracker?.isAuto ? 'Tracker Automatique (Éditable)' : 'Boutique & Merch'}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nom du produit</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Ex: T-Shirt Noir XL, Whey Vanille..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newMerchTracker.name}
                  onChangeText={(t) => setNewMerchTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              {/* Si tracker auto, on permet quand même l'édition pour reclasser si besoin, mais attention */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Type de produit</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {merchTypes.map((act) => (
                    <TouchableOpacity
                      key={act.id}
                      style={[
                        styles.chipButton,
                        newMerchTracker.type === act.id && styles.chipButtonSelected,
                        { borderColor: act.color },
                      ]}
                      onPress={() =>
                        setNewMerchTracker((p) => ({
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
                        color={newMerchTracker.type === act.id ? '#FFF' : act.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newMerchTracker.type === act.id && styles.chipTextSelected,
                        ]}
                      >
                        {act.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Catégorie</Text>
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
                        newMerchTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewMerchTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newMerchTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newMerchTracker.category === cat.id && styles.chipTextSelected,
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
                        newMerchTracker.duration === d.id && styles.durationButtonSelected,
                      ]}
                      onPress={() => setNewMerchTracker((prev) => ({ ...prev, duration: d.id }))}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          newMerchTracker.duration === d.id && styles.durationTextSelected,
                        ]}
                      >
                        {d.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Objectif Vente Mensuel (€)</Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newMerchTracker.target}
                    onChangeText={(t) => setNewMerchTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>{newMerchTracker.unit}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newMerchTracker.color },
                  !newMerchTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newMerchTracker.name.trim()}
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

  durationButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  durationButtonSelected: { backgroundColor: '#AF52DE', borderColor: '#AF52DE' },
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
    backgroundColor: 'rgba(175, 82, 222, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(175, 82, 222, 0.5)',
    borderRadius: 16,
    padding: 18,
  },
  addButtonDisabled: { opacity: 0.5 },
  addButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
