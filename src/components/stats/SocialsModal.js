/* ========================= src/components/stats/SocialsModal.js ========================= */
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

export default function SocialsModal({ visible, onClose, onAddTracker, editingTracker }) {
  const [newSocialTracker, setNewSocialTracker] = useState({
    name: '',
    type: 'views', // Default
    category: 'post',
    target: '',
    unit: 'vues',
    color: '#32ADE6',
    period: 'monthly',
    duration: 'infinite',
  });

  const slideAnim = useRef(new Animated.Value(300)).current;

  // TYPE D'INTERACTION
  const socialTypes = useMemo(
    () => [
      { id: 'views', name: 'Vues / Portée', icon: 'eye', color: '#32ADE6' },
      { id: 'likes', name: 'Likes', icon: 'heart', color: '#FF2D55' },
      { id: 'comments', name: 'Commentaires', icon: 'chatbubbles', color: '#AF52DE' },
      { id: 'shares', name: 'Partages', icon: 'share-social', color: '#FF9F0A' },
    ],
    []
  );

  // TYPE DE CONTENU (Catégorie)
  const categories = useMemo(
    () => ({
      views: [
        { id: 'post', name: 'Post Photo', icon: 'image', color: '#32ADE6' },
        { id: 'video', name: 'Vidéo', icon: 'videocam', color: '#007AFF' },
        { id: 'story', name: 'Story', icon: 'aperture', color: '#5AC8FA' },
      ],
      likes: [
        { id: 'post', name: 'Post', icon: 'image', color: '#FF2D55' },
        { id: 'reel', name: 'Reel', icon: 'film', color: '#FF375F' },
        { id: 'announcement', name: 'Annonce', icon: 'megaphone', color: '#FF9F0A' },
      ],
      comments: [
        { id: 'question', name: 'Question/FAQ', icon: 'help', color: '#AF52DE' },
        { id: 'feedback', name: 'Feedback', icon: 'thumbs-up', color: '#BF5AF2' },
        { id: 'debate', name: 'Débat', icon: 'people', color: '#5856D6' },
      ],
      shares: [
        { id: 'event', name: 'Événement', icon: 'calendar', color: '#FF9F0A' },
        { id: 'promo', name: 'Promo', icon: 'pricetag', color: '#FFD60A' },
      ],
    }),
    []
  );

  const durations = useMemo(
    () => [
      { id: 'infinite', name: 'Toujours', icon: 'infinite' },
      { id: '1month', name: '1 Mois', icon: 'calendar' },
      { id: '1year', name: '1 An', icon: 'calendar-sharp' },
    ],
    []
  );

  useEffect(() => {
    // Auto-update unit
    if (newSocialTracker.type === 'views') setNewSocialTracker((p) => ({ ...p, unit: 'vues' }));
    else if (newSocialTracker.type === 'likes')
      setNewSocialTracker((p) => ({ ...p, unit: 'likes' }));
    else setNewSocialTracker((p) => ({ ...p, unit: 'x' }));
  }, [newSocialTracker.type]);

  useEffect(() => {
    if (visible) {
      if (editingTracker) {
        setNewSocialTracker({
          name: editingTracker.name || '',
          type: editingTracker.type || 'views',
          category: editingTracker.category || 'post',
          target: editingTracker.target?.toString() || '',
          unit: editingTracker.unit || 'vues',
          color: editingTracker.color || '#32ADE6',
          period: editingTracker.period || 'monthly',
          duration: editingTracker.duration || 'infinite',
        });
      } else {
        setNewSocialTracker({
          name: '',
          type: 'views',
          category: 'post',
          target: '',
          unit: 'vues',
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
    if (!newSocialTracker.name.trim()) return;

    const currentList = categories[newSocialTracker.type];
    const selectedCat = currentList.find((c) => c.id === newSocialTracker.category) ||
      currentList[0] || { icon: 'analytics' };

    const tracker = {
      ...newSocialTracker,
      target: parseInt(newSocialTracker.target) || 0,
      icon: selectedCat.icon,
      currentValue: editingTracker?.currentValue || 0,
      entries: editingTracker?.entries || [],
      createdAt: editingTracker?.createdAt || new Date().toISOString(),
    };

    onAddTracker(tracker);
  };

  const currentCategories = categories[newSocialTracker.type] || [];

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
                  {editingTracker ? 'Modifier' : 'Nouveau Post'}
                </Text>
                <Text style={styles.modalSubtitle}>Suivi Réseaux Sociaux</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Titre du Post / Campagne</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Ex: Vidéo Présentation, Post Lundi..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={newSocialTracker.name}
                  onChangeText={(t) => setNewSocialTracker((p) => ({ ...p, name: t }))}
                />
              </View>

              {/* TYPE */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Métrique Principale</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {socialTypes.map((v) => (
                    <TouchableOpacity
                      key={v.id}
                      style={[
                        styles.chipButton,
                        newSocialTracker.type === v.id && styles.chipButtonSelected,
                        { borderColor: v.color },
                      ]}
                      onPress={() =>
                        setNewSocialTracker((p) => ({
                          ...p,
                          type: v.id,
                          color: v.color,
                          category: categories[v.id]?.[0]?.id,
                        }))
                      }
                    >
                      <Ionicons
                        name={v.icon}
                        size={18}
                        color={newSocialTracker.type === v.id ? '#FFF' : v.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newSocialTracker.type === v.id && styles.chipTextSelected,
                        ]}
                      >
                        {v.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* CATEGORIE */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Type de Contenu</Text>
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
                        newSocialTracker.category === cat.id && styles.chipButtonSelected,
                        { borderColor: cat.color },
                      ]}
                      onPress={() => setNewSocialTracker((p) => ({ ...p, category: cat.id }))}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={18}
                        color={newSocialTracker.category === cat.id ? '#FFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          newSocialTracker.category === cat.id && styles.chipTextSelected,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Objectif</Text>
                <View style={styles.targetContainer}>
                  <TextInput
                    style={styles.targetInput}
                    placeholder="0"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="numeric"
                    value={newSocialTracker.target}
                    onChangeText={(t) => setNewSocialTracker((p) => ({ ...p, target: t }))}
                  />
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>{newSocialTracker.unit}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: newSocialTracker.color },
                  !newSocialTracker.name.trim() && styles.addButtonDisabled,
                ]}
                onPress={handleAdd}
                disabled={!newSocialTracker.name.trim()}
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
