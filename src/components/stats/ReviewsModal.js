/* ========================= src/components/stats/ReviewsModal.js ========================= */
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

export default function ReviewsModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newReviewTracker, setNewReviewTracker] = useState({
    name: '',
    type: 'session', // session (scroll horizontal) ou club (général)
    category: 'crossfit',
    target: '5.0',
    unit: '★',
    color: '#32ADE6',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // CONTEXTE (Où demande-t-on l'avis ?)
  const contextTypes = useMemo(
    () => [
      { id: 'session', name: 'Séance / Cours', icon: 'calendar', color: '#32ADE6' },
      { id: 'offer', name: 'Offre / Pack', icon: 'pricetag', color: '#AF52DE' },
      { id: 'club', name: 'Club / Général', icon: 'business', color: '#34C759' },
      { id: 'coach', name: 'Coach Spécifique', icon: 'person', color: '#FF9F0A' },
    ],
    []
  );

  // CATÉGORIES
  const categories = useMemo(
    () => ({
      session: [
        { id: 'crossfit', name: 'CrossFit', icon: 'barbell', color: '#FF3B30' },
        { id: 'yoga', name: 'Yoga/Pilates', icon: 'body', color: '#32ADE6' },
        { id: 'boxing', name: 'Boxe', icon: 'hand-left', color: '#FF9500' },
      ],
      offer: [
        { id: 'subscription', name: 'Abonnement', icon: 'card', color: '#34C759' },
        { id: 'pack', name: 'Pack 10', icon: 'layers', color: '#AF52DE' },
      ],
      club: [
        { id: 'cleanliness', name: 'Propreté', icon: 'water', color: '#32ADE6' },
        { id: 'equipment', name: 'Matériel', icon: 'hammer', color: '#FFD60A' },
        { id: 'atmosphere', name: 'Ambiance', icon: 'musical-notes', color: '#FF2D55' },
      ],
      coach: [
        { id: 'pedagogy', name: 'Pédagogie', icon: 'school', color: '#5856D6' },
        { id: 'energy', name: 'Énergie', icon: 'flash', color: '#FFCC00' },
      ],
    }),
    []
  );

  useEffect(() => {
    if (visible) {
      if (editingTracker) {
        setNewReviewTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'session',
          category: editingTracker.category || 'crossfit',
          target: editingTracker.target?.toString() || '5.0',
          unit: '★',
          color: editingTracker.color || '#32ADE6',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewReviewTracker({
          name: '',
          type: 'session',
          category: 'crossfit',
          target: '5.0',
          unit: '★',
          color: '#32ADE6',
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
    if (!newReviewTracker.name.trim()) return;

    const currentList = categories[newReviewTracker.type] || [];
    const selectedCat = currentList.find((c) => c.id === newReviewTracker.category) ||
      currentList[0] || { icon: 'star' };

    const tracker = {
      ...newReviewTracker,
      target: parseFloat(newReviewTracker.target) || 5.0,
      icon: selectedCat.icon,
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  const currentCategories = categories[newReviewTracker.type] || [];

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
                  {editingTracker ? 'Modifier' : 'Nouveau Suivi Avis'}
                </Text>
                <Text style={styles.modalSubtitle}>Réputation & Feedback</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Titre (ex: Cours de 18h)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Nom du créneau ou service..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newReviewTracker.name}
                  onChangeText={(t) => setNewReviewTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              {/* TYPE (Club vs Session) */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Contexte</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {contextTypes.map((ctx) => (
                    <TouchableOpacity
                      key={ctx.id}
                      style={[
                        styles.chipButton,
                        newReviewTracker.type === ctx.id && styles.chipButtonSelected,
                        { borderColor: ctx.color },
                      ]}
                      onPress={() =>
                        setNewReviewTracker((p) => ({
                          ...p,
                          type: ctx.id,
                          color: ctx.color,
                          category: categories[ctx.id]?.[0]?.id,
                        }))
                      }
                    >
                      <Ionicons
                        name={ctx.icon}
                        size={18}
                        color={newReviewTracker.type === ctx.id ? '#FFF' : ctx.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newReviewTracker.type === ctx.id && styles.chipTextSelected,
                        ]}
                      >
                        {ctx.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* CATEGORIE */}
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
                        newReviewTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewReviewTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newReviewTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newReviewTracker.category === cat.id && styles.chipTextSelected,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Objectif Note (/5)</Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="5.0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newReviewTracker.target}
                    onChangeText={(t) => setNewReviewTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>★</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newReviewTracker.color },
                  !newReviewTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newReviewTracker.name.trim()}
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
    backgroundColor: 'rgba(50, 173, 230, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(50, 173, 230, 0.5)',
    borderRadius: 16,
    padding: 18,
  },
  addButtonDisabled: { opacity: 0.5 },
  addButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
