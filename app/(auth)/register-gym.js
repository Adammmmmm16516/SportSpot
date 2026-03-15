/* ========================= app/(auth)/register-gym.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Dumbbell,
  Mail,
  Lock,
  MapPin,
  Phone,
  FileText,
  ArrowLeft,
  ChevronRight,
  CheckCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  Swords,
  Trophy,
  Wind,
  Waves,
  Music,
  Mountain,
  Users,
  Check,
  Plus,
  Trash2,
  Clock,
  Minus,
  ChevronDown,
  User,
  Award,
  LayoutGrid,
  Tag,
  Banknote,
  Calendar,
  Timer,
  X,
  TrendingUp,
  BarChart3,
  Star,
} from 'lucide-react-native';
import React, { useState, useRef, useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
  UIManager,
  Dimensions,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGym } from '../../src/services/authService';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width, height } = Dimensions.get('window');

const SPORTS_DATA = [
  {
    id: 'combat',
    label: 'Sports de Combat',
    icon: Swords,
    subSports: [
      'MMA',
      'Boxe Anglaise',
      'Muay Thai',
      'Kickboxing',
      'Jiu-Jitsu Brésilien',
      'Judo',
      'Karaté',
      'Lutte',
      'Grappling',
      'Krav Maga',
    ],
  },
  {
    id: 'fitness',
    label: 'Muscu & Fitness',
    icon: Dumbbell,
    subSports: [
      'Musculation',
      'CrossFit',
      'Bodybuilding',
      'Fitness',
      'Haltérophilie',
      'Powerlifting',
      'Street Workout',
      'HIIT',
      'Circuit Training',
    ],
  },
  {
    id: 'raquette',
    label: 'Raquette',
    icon: Trophy,
    subSports: ['Tennis', 'Padel', 'Badminton', 'Squash', 'Tennis de Table'],
  },
  {
    id: 'collectif',
    label: 'Sports Co',
    icon: Users,
    subSports: ['Football', 'Futsal', 'Basketball', 'Rugby', 'Handball', 'Volleyball'],
  },
  {
    id: 'zen',
    label: 'Bien-être',
    icon: Wind,
    subSports: ['Yoga', 'Pilates', 'Stretching', 'Méditation'],
  },
  {
    id: 'aquatique',
    label: 'Aquatique',
    icon: Waves,
    subSports: ['Natation', 'Aquagym', 'Aquabike'],
  },
  {
    id: 'danse',
    label: 'Danse',
    icon: Music,
    subSports: ['Danse Classique', 'Hip-Hop', 'Salsa', 'Zumba', 'Pole Dance'],
  },
  {
    id: 'outdoor',
    label: 'Outdoor',
    icon: Mountain,
    subSports: ['Escalade', 'Athlétisme', 'Triathlon', 'Cyclisme', 'Running'],
  },
];

const TIME_SLOTS = (() => {
  const times = [];
  for (let i = 6; i <= 23; i++) {
    const hour = i < 10 ? `0${i}` : i;
    times.push(`${hour}:00`, `${hour}:30`);
  }
  return times;
})();

const TimePickerModal = ({ visible, onClose, onSelect, title }) => (
  <Modal transparent visible={visible} animationType="fade">
    <TouchableOpacity style={styles.modalOverlay} onPress={onClose} activeOpacity={1}>
      <View style={styles.pickerModalContent}>
        <View style={styles.pickerHeader}>
          <Text style={styles.pickerTitle}>{title}</Text>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color="rgba(255,255,255,0.5)" />
          </TouchableOpacity>
        </View>
        <View style={{ height: 250 }}>
          <FlatList
            data={TIME_SLOTS}
            keyExtractor={(item) => item}
            showsVerticalScrollIndicator={true}
            indicatorStyle="white"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.pickerItem}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                <Text style={styles.pickerItemText}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </TouchableOpacity>
  </Modal>
);

const FreeTrialCounter = ({ count, onChange }) => (
  <View style={styles.counterContainer}>
    <View style={styles.counterInfo}>
      <Text style={styles.counterLabel}>Séances d'essai gratuites</Text>
      <Text style={styles.counterSub}>Offrez une première expérience</Text>
    </View>
    <View style={styles.counterControls}>
      <TouchableOpacity
        style={styles.counterBtn}
        onPress={() => onChange(Math.max(0, count - 1))}
        activeOpacity={0.7}
      >
        <Minus size={20} color="#FFF" />
      </TouchableOpacity>
      <View style={styles.counterValueWrapper}>
        <Text style={styles.counterValue}>{count}</Text>
      </View>
      <TouchableOpacity
        style={[styles.counterBtn, styles.counterBtnActive]}
        onPress={() => onChange(count + 1)}
        activeOpacity={0.7}
      >
        <Plus size={20} color="#000" />
      </TouchableOpacity>
    </View>
  </View>
);

const HoursBuilder = ({ hours, onUpdate }) => {
  const days = [
    { key: 'monday', label: 'Lundi' },
    { key: 'tuesday', label: 'Mardi' },
    { key: 'wednesday', label: 'Mercredi' },
    { key: 'thursday', label: 'Jeudi' },
    { key: 'friday', label: 'Vendredi' },
    { key: 'saturday', label: 'Samedi' },
    { key: 'sunday', label: 'Dimanche' },
  ];
  const [activePicker, setActivePicker] = useState(null);

  return (
    <View style={styles.cardSection}>
      {days.map((day) => (
        <View key={day.key} style={styles.hourRowItem}>
          <TouchableOpacity
            style={styles.dayToggle}
            onPress={() => onUpdate(day.key, 'isOpen', !hours[day.key].isOpen)}
          >
            <View style={[styles.checkbox, hours[day.key].isOpen && styles.checkboxActive]}>
              {hours[day.key].isOpen && <Check size={12} color="#000" strokeWidth={4} />}
            </View>
            <Text style={[styles.dayLabelText, hours[day.key].isOpen && { color: '#FFF' }]}>
              {day.label}
            </Text>
          </TouchableOpacity>

          {hours[day.key].isOpen ? (
            <View style={styles.hourInputsRow}>
              <TouchableOpacity
                onPress={() => setActivePicker({ day: day.key, type: 'open' })}
                style={styles.miniTimeBtn}
              >
                <Text style={styles.miniTimeText}>{hours[day.key].open}</Text>
              </TouchableOpacity>
              <Text style={{ color: 'rgba(255,255,255,0.3)' }}>-</Text>
              <TouchableOpacity
                onPress={() => setActivePicker({ day: day.key, type: 'close' })}
                style={styles.miniTimeBtn}
              >
                <Text style={styles.miniTimeText}>{hours[day.key].close}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.closedText}>Fermé</Text>
          )}
        </View>
      ))}
      {activePicker && (
        <TimePickerModal
          visible={!!activePicker}
          onClose={() => setActivePicker(null)}
          onSelect={(time) => onUpdate(activePicker.day, activePicker.type, time)}
          title={activePicker.type === 'open' ? 'Ouverture' : 'Fermeture'}
        />
      )}
    </View>
  );
};

const CoachBuilder = ({ coaches, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [bio, setBio] = useState('');
  const handleAdd = () => {
    if (!name || !specialty) return Alert.alert('Incomplet', 'Nom et spécialité requis');
    onAdd({ id: Date.now().toString(), name, specialty, bio });
    setName('');
    setSpecialty('');
    setBio('');
  };
  return (
    <View style={styles.cardSection}>
      <View style={styles.inputStack}>
        <View style={styles.miniInput}>
          <User size={16} color="rgba(255,255,255,0.4)" />
          <TextInput
            style={styles.miniInputText}
            placeholder="Nom du Coach"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={name}
            onChangeText={setName}
            spellCheck={false}
            autoCorrect={false}
            textContentType="oneTimeCode"
            autoComplete="off"
          />
        </View>
        <View style={styles.miniInput}>
          <Award size={16} color="rgba(255,255,255,0.4)" />
          <TextInput
            style={styles.miniInputText}
            placeholder="Spécialité"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={specialty}
            onChangeText={setSpecialty}
            spellCheck={false}
            autoCorrect={false}
            textContentType="oneTimeCode"
            autoComplete="off"
          />
        </View>
        <View
          style={[styles.miniInput, { height: 80, alignItems: 'flex-start', paddingVertical: 10 }]}
        >
          <FileText size={16} color="rgba(255,255,255,0.4)" style={{ marginTop: 2 }} />
          <TextInput
            style={[styles.miniInputText, { height: 60 }]}
            placeholder="Bio courte..."
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={bio}
            onChangeText={setBio}
            multiline
            textAlignVertical="top"
            spellCheck={false}
            autoCorrect={false}
            textContentType="oneTimeCode"
            autoComplete="off"
          />
        </View>
        <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>Ajouter ce profil</Text>
          <Plus size={18} color="#000" />
        </TouchableOpacity>
      </View>
      {coaches.length > 0 && (
        <View style={styles.listContainer}>
          {coaches.map((item) => (
            <View key={item.id} style={styles.coachCard}>
              <View style={styles.coachAvatar}>
                <Text style={styles.avatarText}>{item.name.substring(0, 2).toUpperCase()}</Text>
              </View>
              <View style={styles.coachInfo}>
                <Text style={styles.listTitle}>{item.name}</Text>
                <Text style={styles.listSub}>{item.specialty}</Text>
              </View>
              <TouchableOpacity onPress={() => onDelete(item.id)}>
                <Trash2 size={18} color="#FF453A" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const OffreBuilder = ({ offers, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [prices, setPrices] = useState({ session: '', month: '', year: '' });
  const [planning, setPlanning] = useState([]);

  const [showPlanningModal, setShowPlanningModal] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);

  const [selectedDay, setSelectedDay] = useState('Lundi');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [activity, setActivity] = useState('');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const addSession = () => {
    if (!start || !end || !activity) return Alert.alert('Erreur', 'Complétez le créneau');
    setPlanning([
      ...planning,
      { id: Date.now().toString(), day: selectedDay, startTime: start, endTime: end, activity },
    ]);
    setActivity('');
  };

  const handleSaveOffer = () => {
    if (!name || (!prices.session && !prices.month && !prices.year))
      return Alert.alert('Erreur', 'Nom et au moins un tarif requis');
    onAdd({ id: Date.now().toString(), name, prices, planning });
    setName('');
    setPrices({ session: '', month: '', year: '' });
    setPlanning([]);
  };

  return (
    <View style={styles.cardSection}>
      <Text style={styles.miniLabel}>NOUVELLE OFFRE PERSONNALISÉE</Text>
      <View style={[styles.miniInput, { marginBottom: 15 }]}>
        <Tag size={16} color="#34C759" />
        <TextInput
          style={styles.miniInputText}
          placeholder="Nom de l'offre (ex: Muay Thai Enfant)"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={name}
          onChangeText={setName}
          textContentType="oneTimeCode"
          autoComplete="off"
        />
      </View>

      <View style={styles.rowInputs}>
        <TouchableOpacity style={styles.actionPillBtn} onPress={() => setShowPricingModal(true)}>
          <Banknote size={16} color="#34C759" />
          <Text style={styles.actionPillText}>Gérer Tarifs</Text>
          {(prices.session || prices.month || prices.year) && <View style={styles.activeDot} />}
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionPillBtn} onPress={() => setShowPlanningModal(true)}>
          <Calendar size={16} color="#34C759" />
          <Text style={styles.actionPillText}>Gérer Planning</Text>
          {planning.length > 0 && <View style={styles.activeDot} />}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleSaveOffer}>
        <Text style={styles.addBtnText}>Enregistrer l'offre</Text>
        <Plus size={18} color="#000" />
      </TouchableOpacity>

      {offers.length > 0 && (
        <View style={styles.listContainer}>
          {offers.map((o) => (
            <View key={o.id} style={styles.offerCard}>
              <View style={styles.offerIconBox}>
                <Tag size={18} color="#34C759" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{o.name}</Text>
                <Text style={styles.listSub}>
                  {o.prices.month ? `${o.prices.month}€/m ` : ''}
                  {o.prices.session ? `• ${o.prices.session}€/u ` : ''}
                  {o.prices.year ? `• ${o.prices.year}€/an ` : ''}• {o.planning.length} cours
                </Text>
              </View>
              <TouchableOpacity onPress={() => onDelete(o.id)} style={styles.deleteCircle}>
                <Trash2 size={16} color="#FF453A" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* MODAL TARIFICATION */}
      <Modal visible={showPricingModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.premiumModal]}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalIconCircle}>
                <Banknote size={24} color="#34C759" />
              </View>
              <Text style={styles.modalTitle}>Tarification</Text>
            </View>
            <Text style={styles.modalSubtitle}>
              Définissez les prix pour {name || 'cette offre'}
            </Text>
            <View style={styles.pricingInputsBox}>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>À L'UNITÉ</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput
                    style={styles.priceInputModal}
                    placeholder="0.00"
                    keyboardType="numeric"
                    value={prices.session}
                    onChangeText={(t) => setPrices({ ...prices, session: t })}
                    placeholderTextColor="#444"
                    textContentType="oneTimeCode"
                    autoComplete="off"
                  />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>MENSUEL</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput
                    style={styles.priceInputModal}
                    placeholder="0.00"
                    keyboardType="numeric"
                    value={prices.month}
                    onChangeText={(t) => setPrices({ ...prices, month: t })}
                    placeholderTextColor="#444"
                    textContentType="oneTimeCode"
                    autoComplete="off"
                  />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>ANNUEL</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput
                    style={styles.priceInputModal}
                    placeholder="0.00"
                    keyboardType="numeric"
                    value={prices.year}
                    onChangeText={(t) => setPrices({ ...prices, year: t })}
                    placeholderTextColor="#444"
                    textContentType="oneTimeCode"
                    autoComplete="off"
                  />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity
              style={styles.saveModalBtn}
              onPress={() => setShowPricingModal(false)}
            >
              <Text style={styles.saveModalText}>Valider les tarifs</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL PLANNING */}
      <Modal visible={showPlanningModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              styles.premiumModal,
              { maxHeight: height * 0.85, flex: 1, display: 'flex' },
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <View style={styles.fixedHeaderIcon}>
                <Calendar size={24} color="#34C759" />
              </View>
              <Text style={styles.modalTitleCentered}>Planning des cours</Text>
            </View>

            <View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.daysScroll}
              >
                {['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map(
                  (d) => (
                    <TouchableOpacity
                      key={d}
                      style={[styles.dayChipModal, selectedDay === d && styles.dayChipActiveModal]}
                      onPress={() => setSelectedDay(d)}
                    >
                      <Text
                        style={[
                          styles.dayTextModal,
                          selectedDay === d && styles.dayTextActiveModal,
                        ]}
                      >
                        {d}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </ScrollView>

              <View style={styles.planningFormCard}>
                <View style={styles.rowInputs}>
                  <TouchableOpacity
                    style={styles.timePickerBtn}
                    onPress={() => setShowStartPicker(true)}
                  >
                    <Clock size={14} color="#34C759" />
                    <Text style={styles.timePickerText}>{start || 'Début'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.timePickerBtn}
                    onPress={() => setShowEndPicker(true)}
                  >
                    <Clock size={14} color="#34C759" />
                    <Text style={styles.timePickerText}>{end || 'Fin'}</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.activityInputModal}
                  placeholder="Activité"
                  placeholderTextColor="#444"
                  value={activity}
                  onChangeText={setActivity}
                  textContentType="oneTimeCode"
                  autoComplete="off"
                />
                <TouchableOpacity style={styles.addSessionBtnModal} onPress={addSession}>
                  <Plus size={18} color="#000" strokeWidth={3} />
                  <Text style={styles.addSessionTextModal}>Ajouter ce créneau</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.listHeaderLabel}>CRÉNEAUX AJOUTÉS ({planning.length})</Text>
            <ScrollView style={styles.sessionsListModal} showsVerticalScrollIndicator={false}>
              {planning.length === 0 ? (
                <Text style={styles.emptySessionsText}>Aucun créneau pour le moment</Text>
              ) : (
                planning.map((p, i) => (
                  <View key={i} style={styles.sessionItemModal}>
                    <View style={styles.sessionTimeBadge}>
                      <Text style={styles.sessionTimeText}>{p.day.slice(0, 3)}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.sessionActivityText}>{p.activity}</Text>
                      <Text style={styles.sessionHoursText}>
                        {p.startTime} — {p.endTime}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setPlanning(planning.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 size={16} color="#FF453A" />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.saveModalBtn}
              onPress={() => setShowPlanningModal(false)}
            >
              <Text style={styles.saveModalText}>Terminer</Text>
            </TouchableOpacity>
          </View>
        </View>
        <TimePickerModal
          visible={showStartPicker}
          onClose={() => setShowStartPicker(false)}
          onSelect={setStart}
          title="Début"
        />
        <TimePickerModal
          visible={showEndPicker}
          onClose={() => setShowEndPicker(false)}
          onSelect={setEnd}
          title="Fin"
        />
      </Modal>
    </View>
  );
};

const CoachingBuilder = ({ coachingOffers, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('');

  const handleAdd = () => {
    if (!name || !price || !duration) return Alert.alert('Erreur', 'Tous les champs sont requis');
    onAdd({ id: Date.now().toString(), name, price, duration });
    setName('');
    setPrice('');
    setDuration('');
  };

  return (
    <View style={styles.cardSection}>
      <Text style={styles.miniLabel}>CRÉER UN SERVICE COACHING</Text>
      <View style={styles.miniInput}>
        <User size={16} color="#34C759" />
        <TextInput
          style={styles.miniInputText}
          placeholder="Nom"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={name}
          onChangeText={setName}
          textContentType="oneTimeCode"
          autoComplete="off"
        />
      </View>
      <View style={styles.rowInputs}>
        <View style={[styles.miniInput, { flex: 1 }]}>
          <Banknote size={14} color="#34C759" />
          <TextInput
            style={styles.miniInputText}
            placeholder="Prix €"
            keyboardType="numeric"
            value={price}
            onChangeText={setPrice}
            textContentType="oneTimeCode"
            autoComplete="off"
          />
        </View>
        <View style={[styles.miniInput, { flex: 1 }]}>
          <Timer size={14} color="#34C759" />
          <TextInput
            style={styles.miniInputText}
            placeholder="Durée (min)"
            keyboardType="numeric"
            value={duration}
            onChangeText={setDuration}
            textContentType="oneTimeCode"
            autoComplete="off"
          />
        </View>
      </View>
      <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleAdd}>
        <Text style={styles.addBtnText}>Ajouter le service</Text>
        <Plus size={18} color="#000" />
      </TouchableOpacity>

      {coachingOffers.length > 0 && (
        <View style={styles.listContainer}>
          {coachingOffers.map((c) => (
            <View key={c.id} style={styles.offerCard}>
              <View style={styles.offerIconBox}>
                <Award size={18} color="#34C759" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{c.name}</Text>
                <Text style={styles.listSub}>
                  {c.price}€ • {c.duration} minutes
                </Text>
              </View>
              <TouchableOpacity onPress={() => onDelete(c.id)} style={styles.deleteCircle}>
                <Trash2 size={16} color="#FF453A" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const TwoLevelSportSelector = ({ selectedDisciplines, onToggle, onCategoryChange }) => {
  const [selectedCategory, setSelectedCategory] = React.useState(SPORTS_DATA[0]);
  const handleCatSelect = (cat) => {
    setSelectedCategory(cat);
    onCategoryChange(cat.id);
  };
  return (
    <View>
      <Text style={styles.sectionLabel}>1. Filtrez par catégorie</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollCategoryContent}
      >
        {SPORTS_DATA.map((cat) => {
          const isCatActive = selectedCategory.id === cat.id;
          const Icon = cat.icon;
          const hasSelection = cat.subSports.some((s) => selectedDisciplines.includes(s));
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.catCard, isCatActive && styles.catCardActive]}
              onPress={() => handleCatSelect(cat)}
              activeOpacity={0.8}
            >
              <View style={[styles.catIconCircle, isCatActive && styles.catIconCircleActive]}>
                <Icon size={22} color={isCatActive ? '#000' : '#FFF'} />
              </View>
              <Text style={[styles.catText, isCatActive && styles.catTextActive]}>{cat.label}</Text>
              {hasSelection && !isCatActive && <View style={styles.notifDot} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          marginBottom: 2,
          marginTop: 4,
        }}
      >
        <Text style={styles.sectionLabel}>2. Sélectionnez vos disciplines</Text>
        <Text style={{ color: '#34C759', fontSize: 14, fontWeight: '700' }}>
          {selectedDisciplines.length} choix
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollSubContent}
      >
        {selectedCategory.subSports.map((sport) => {
          const isSportActive = selectedDisciplines.includes(sport);
          return (
            <TouchableOpacity
              key={sport}
              style={[styles.subCard, isSportActive && styles.subCardActive]}
              onPress={() => onToggle(sport)}
              activeOpacity={0.7}
            >
              {isSportActive && (
                <Check size={14} color="#000" strokeWidth={3} style={{ marginRight: 6 }} />
              )}
              <Text style={[styles.subText, isSportActive && styles.subTextActive]}>{sport}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const AmenitySelector = ({ selected = [], onToggle }) => {
  const amenities = [
    'Douches',
    'Vestiaires',
    'Parking',
    'Climatisation',
    'Wifi',
    'Sauna/Hammam',
    'Espace Détente',
    'Boutique',
    'Cours Co',
    'Piscine',
    'Ring/Cage',
    'Matériel Eleiko',
  ];
  return (
    <View style={styles.chipsContainer}>
      {amenities.map((item) => (
        <TouchableOpacity
          key={item}
          style={[styles.chip, selected.includes(item) && styles.chipActive]}
          onPress={() => onToggle(item)}
        >
          <Text style={[styles.chipText, selected.includes(item) && styles.chipTextActive]}>
            {item}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export default function RegisterGym() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Form States
  const [selectedParentCatId, setSelectedParentCatId] = useState('combat');
  const [disciplines, setDisciplines] = useState([]);
  const [gymName, setGymName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [description, setDescription] = useState('');
  const [amenities, setAmenities] = useState([]);
  const [freeTrials, setFreeTrials] = useState(1);
  const [offres, setOffres] = useState([]);
  const [coachingOffers, setCoachingOffers] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [courtCount, setCourtCount] = useState('');
  const [surfaceType, setSurfaceType] = useState('');

  // Step 6: Pricing
  const [selectedPlan, setSelectedPlan] = useState('partner_plus'); // interaction, partner_plus, stats_pro

  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [coordinates, setCoordinates] = useState(null);

  const [openingHours, setOpeningHours] = useState({
    monday: { isOpen: true, open: '08:00', close: '22:00' },
    tuesday: { isOpen: true, open: '08:00', close: '22:00' },
    wednesday: { isOpen: true, open: '08:00', close: '22:00' },
    thursday: { isOpen: true, open: '08:00', close: '22:00' },
    friday: { isOpen: true, open: '08:00', close: '22:00' },
    saturday: { isOpen: true, open: '09:00', close: '20:00' },
    sunday: { isOpen: false, open: '09:00', close: '18:00' },
  });

  const hasCourts =
    ['raquette', 'collectif'].includes(selectedParentCatId) ||
    disciplines.some((d) => ['Padel', 'Tennis', 'Football', 'Futsal'].includes(d));
  const hasMuscu =
    disciplines.includes('Musculation') ||
    disciplines.includes('Fitness') ||
    disciplines.includes('CrossFit');

  const toggleDiscipline = (s) =>
    setDisciplines((prev) => (prev.includes(s) ? prev.filter((d) => d !== s) : [...prev, s]));
  const updateHours = (day, field, value) =>
    setOpeningHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }));
  const toggleAmenity = (item) =>
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  const addCoach = (coach) => setCoaches([...coaches, coach]);
  const removeCoach = (id) => setCoaches(coaches.filter((c) => c.id !== id));

  const fetchAddressSuggestions = async (text) => {
    setAddress(text);
    if (text.length > 2) {
      setIsSearchingAddress(true);
      try {
        const response = await fetch(
          `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(text)}&limit=8`
        );
        const data = await response.json();
        if (data.features) setAddressSuggestions(data.features);
      } catch (error) {
        console.log(error);
      } finally {
        setIsSearchingAddress(false);
      }
    } else {
      setAddressSuggestions([]);
    }
  };

  const selectAddress = (item) => {
    setAddress(item.properties.name || item.properties.label);
    setCity(item.properties.city);
    setZip(item.properties.postcode);
    setCoordinates(item.geometry.coordinates);
    setAddressSuggestions([]);
    setShowAddressModal(false);
  };

  const animateTransition = (callback) => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: -50, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      callback();
      slideAnim.setValue(50);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.poly(4)),
        }),
      ]).start();
    });
  };

  const handleRegister = async () => {
    setLoading(true);
    try {
      const primarySport = disciplines[0];
      const parentCategoryLabel =
        SPORTS_DATA.find((cat) => cat.id === selectedParentCatId)?.label || 'Autre';

      const gymData = {
        gymName,
        disciplines,
        primarySport,
        parentCategory: parentCategoryLabel,
        parentCategoryId: selectedParentCatId,
        email,
        phone,
        address,
        city,
        zip,
        coordinates,
        description,
        offers: offres,
        coachingOffers,
        openingHours,
        freeTrials,
        amenities,
        coaches,
        details: hasCourts ? { courtCount, surfaceType } : {},
        features: { hasCourts, hasMuscu, hasOffers: offres.length > 0 },
        rating: 5.0,
        reviewCount: 0,
        subscription: {
          plan: selectedPlan,
          status: 'active',
          startDate: new Date().toISOString(),
        },
      };

      // Appel au service externe pour créer la salle (et gérer le rollback en cas d'erreur Firestore)
      await registerGym(gymData, password);
      
      router.replace('/(gym-tabs)');
    } catch (error) {
      Alert.alert('Erreur', error.message);
    } finally {
      setLoading(false);
    }
  };

  const validateStep1 = () => {
    if (disciplines.length === 0) return Alert.alert('Erreur', 'Sélection requise');
    animateTransition(() => setStep(2));
  };
  const validateStep2 = () => {
    if (!gymName || !email || !password || !phone) return Alert.alert('Erreur', 'Champs requis');
    if (password !== confirmPassword) return Alert.alert('Erreur', 'Mots de passe différents');
    animateTransition(() => setStep(3));
  };
  const validateStep3 = () => {
    if (!address || !city || !zip) return Alert.alert('Erreur', 'Adresse incomplète');
    animateTransition(() => setStep(4));
  };
  const validateStep4 = () => {
    if (!description) return Alert.alert('Erreur', 'Description requise');
    animateTransition(() => setStep(5));
  };
  const validateStep5 = () => {
    animateTransition(() => setStep(6));
  };
  const handleBack = () => {
    if (step > 1) animateTransition(() => setStep(step - 1));
    else router.back();
  };

  const getStepTitle = () => {
    switch (step) {
      case 1:
        return { title: 'Disciplines', sub: 'Que proposez-vous ?' };
      case 2:
        return { title: 'Identité', sub: 'Informations de gestion.' };
      case 3:
        return { title: 'Localisation', sub: 'Où êtes-vous situé ?' };
      case 4:
        return { title: 'Votre Offre', sub: 'Tarifs et plannings.' };
      case 5:
        return { title: "L'Équipe", sub: 'Vos coachs & validation.' };
      case 6:
        return { title: 'Formule', sub: 'Choisissez votre abonnement.' };
      default:
        return { title: '', sub: '' };
    }
  };

  const B2BPricingCard = ({ id, title, price, subtitle, features, recommended }) => (
    <TouchableOpacity
      style={[styles.b2bCard, selectedPlan === id && styles.b2bCardActive]}
      onPress={() => setSelectedPlan(id)}
      activeOpacity={0.9}
    >
      {recommended && (
        <View style={styles.b2bBadge}>
          <Text style={styles.b2bBadgeText}>RECOMMANDE</Text>
        </View>
      )}
      <View style={styles.b2bHeader}>
        <View style={styles.b2bHeaderTop}>
          <Text style={styles.b2bTitle}>{title}</Text>
          <View style={[styles.radioCircle, selectedPlan === id && styles.radioActive]}>
            {selectedPlan === id && <View style={styles.radioDot} />}
          </View>
        </View>
        <Text style={styles.b2bPrice}>{price}</Text>
        <Text style={styles.b2bSubtitle}>{subtitle}</Text>
      </View>
      <View style={styles.b2bFeatures}>
        {features.map((feat, i) => (
          <View key={i} style={styles.featureRow}>
            <Check size={14} color={selectedPlan === id ? '#34C759' : 'gray'} />
            <Text style={[styles.featureText, { color: selectedPlan === id ? '#FFF' : 'gray' }]}>
              {feat}
            </Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  const secureInputStyle = [styles.textInput, { backgroundColor: 'transparent' }];

  return (
    <SafeAreaProvider>
      <View style={styles.mainContainer}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <LinearGradient
          colors={['#050505', '#121212', '#1E1E1E']}
          style={StyleSheet.absoluteFillObject}
        />
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
          >
            <View style={styles.headerContainer}>
              <View style={styles.navBar}>
                <TouchableOpacity style={styles.iconButton} onPress={handleBack}>
                  <ArrowLeft color="#FFF" size={24} />
                </TouchableOpacity>
                <View style={styles.progressBarBg}>
                  <Animated.View
                    style={[styles.progressBarFill, { width: `${(step / 6) * 100}%` }]}
                  />
                </View>
                <View style={{ width: 40 }} />
              </View>
              <View style={{ marginTop: 5 }}>
                <Text style={styles.bigTitle}>{getStepTitle().title}</Text>
                <Text style={styles.subTitle}>{getStepTitle().sub}</Text>
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
              >
                <Animated.View
                  style={{
                    opacity: fadeAnim,
                    transform: [{ translateX: slideAnim }],
                    width: '100%',
                    gap: 16,
                  }}
                >
                  {step === 1 && (
                    <>
                      <TwoLevelSportSelector
                        selectedDisciplines={disciplines}
                        onToggle={toggleDiscipline}
                        onCategoryChange={setSelectedParentCatId}
                      />
                      <TouchableOpacity style={styles.mainButton} onPress={validateStep1}>
                        <Text style={styles.mainButtonText}>Continuer</Text>
                        <View style={styles.btnIconBg}>
                          <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                        </View>
                      </TouchableOpacity>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconWrapper}>
                          <Dumbbell size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={secureInputStyle}
                          placeholder="Nom de la salle"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={gymName}
                          onChangeText={setGymName}
                          spellCheck={false}
                          autoCorrect={false}
                          textContentType="oneTimeCode"
                          autoComplete="off"
                        />
                      </View>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconWrapper}>
                          <Phone size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={secureInputStyle}
                          placeholder="Téléphone"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={phone}
                          onChangeText={setPhone}
                          keyboardType="phone-pad"
                          textContentType="oneTimeCode"
                          autoComplete="off"
                        />
                      </View>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconWrapper}>
                          <Mail size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={secureInputStyle}
                          placeholder="Email"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={email}
                          onChangeText={setEmail}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          textContentType="oneTimeCode"
                          autoComplete="off"
                        />
                      </View>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconWrapper}>
                          <Lock size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={secureInputStyle}
                          placeholder="Mot de passe"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!showPass}
                          textContentType="oneTimeCode"
                          autoComplete="off"
                          autoCorrect={false}
                        />
                        <TouchableOpacity
                          onPress={() => setShowPass(!showPass)}
                          style={styles.rightIconWrapper}
                        >
                          {showPass ? (
                            <EyeOff size={20} color="rgba(255,255,255,0.4)" />
                          ) : (
                            <Eye size={20} color="rgba(255,255,255,0.4)" />
                          )}
                        </TouchableOpacity>
                      </View>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconWrapper}>
                          <ShieldCheck size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <TextInput
                          style={secureInputStyle}
                          placeholder="Confirmer mot de passe"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          value={confirmPassword}
                          onChangeText={setConfirmPassword}
                          secureTextEntry
                          textContentType="oneTimeCode"
                          autoComplete="off"
                          autoCorrect={false}
                        />
                      </View>
                      <TouchableOpacity style={styles.mainButton} onPress={validateStep2}>
                        <Text style={styles.mainButtonText}>Suivant</Text>
                        <View style={styles.btnIconBg}>
                          <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                        </View>
                      </TouchableOpacity>
                    </>
                  )}

                  {step === 3 && (
                    <View style={{ gap: 16 }}>
                      <TouchableOpacity
                        style={styles.inputContainer}
                        activeOpacity={0.8}
                        onPress={() => setShowAddressModal(true)}
                      >
                        <View style={styles.iconWrapper}>
                          <MapPin size={20} color="rgba(255,255,255,0.4)" />
                        </View>
                        <View style={{ flex: 1, paddingLeft: 15, justifyContent: 'center' }}>
                          <Text
                            style={{
                              color: address ? '#FFF' : 'rgba(255,255,255,0.3)',
                              fontSize: 16,
                            }}
                          >
                            {address || 'Rechercher une adresse...'}
                          </Text>
                        </View>
                        <ChevronRight
                          size={20}
                          color="rgba(255,255,255,0.4)"
                          style={{ marginRight: 15 }}
                        />
                      </TouchableOpacity>

                      <View style={styles.row}>
                        <View style={[styles.inputContainer, { flex: 1 }]}>
                          <TextInput
                            style={[styles.textInput, { paddingLeft: 20 }]}
                            placeholder="Ville"
                            placeholderTextColor="rgba(255,255,255,0.3)"
                            value={city}
                            editable={false}
                          />
                        </View>
                        <View style={[styles.inputContainer, { width: 100 }]}>
                          <TextInput
                            style={[styles.textInput, { paddingLeft: 20 }]}
                            placeholder="CP"
                            placeholderTextColor="rgba(255,255,255,0.3)"
                            value={zip}
                            editable={false}
                            keyboardType="numeric"
                          />
                        </View>
                      </View>
                      <TouchableOpacity style={styles.mainButton} onPress={validateStep3}>
                        <Text style={styles.mainButtonText}>Suivant</Text>
                        <View style={styles.btnIconBg}>
                          <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                        </View>
                      </TouchableOpacity>
                    </View>
                  )}

                  {step === 4 && (
                    <>
                      <FreeTrialCounter count={freeTrials} onChange={setFreeTrials} />
                      {(hasMuscu || !hasCourts) && (
                        <>
                          <Text style={[styles.label, { marginTop: 24 }]}>
                            Accès libre (Horaires)
                          </Text>
                          <HoursBuilder hours={openingHours} onUpdate={updateHours} />
                        </>
                      )}
                      {hasCourts && (
                        <>
                          <Text style={[styles.label, { marginTop: 24 }]}>Installations</Text>
                          <View style={styles.cardSection}>
                            <View style={styles.rowInputs}>
                              <LayoutGrid size={20} color="rgba(255,255,255,0.4)" />
                              <TextInput
                                style={styles.textInputSimple}
                                placeholder="Nombre de terrains"
                                value={courtCount}
                                onChangeText={setCourtCount}
                                keyboardType="numeric"
                                textContentType="oneTimeCode"
                                autoComplete="off"
                              />
                            </View>
                            <View style={styles.rowInputs}>
                              <MapPin size={20} color="rgba(255,255,255,0.4)" />
                              <TextInput
                                style={styles.textInputSimple}
                                placeholder="Surface"
                                value={surfaceType}
                                onChangeText={setSurfaceType}
                                textContentType="oneTimeCode"
                                autoComplete="off"
                              />
                            </View>
                          </View>
                        </>
                      )}
                      <Text style={[styles.label, { marginTop: 24 }]}>Vos Offres de cours</Text>
                      <OffreBuilder
                        offers={offres}
                        onAdd={(o) => setOffres([...offres, o])}
                        onDelete={(id) => setOffres(offres.filter((o) => o.id !== id))}
                      />
                      <Text style={[styles.label, { marginTop: 24 }]}>Coaching Personnel</Text>
                      <CoachingBuilder
                        coachingOffers={coachingOffers}
                        onAdd={(c) => setCoachingOffers([...coachingOffers, c])}
                        onDelete={(id) =>
                          setCoachingOffers(coachingOffers.filter((c) => c.id !== id))
                        }
                      />
                      <Text style={[styles.label, { marginTop: 24 }]}>Équipements & Services</Text>
                      <AmenitySelector selected={amenities} onToggle={toggleAmenity} />
                      <Text style={[styles.label, { marginTop: 24 }]}>Description</Text>
                      <View
                        style={[styles.inputContainer, { height: 120, alignItems: 'flex-start' }]}
                      >
                        <FileText
                          size={20}
                          color="rgba(255,255,255,0.4)"
                          style={{ marginTop: 18, marginLeft: 15 }}
                        />
                        <TextInput
                          style={[styles.textInput, { height: 120, paddingTop: 18 }]}
                          placeholder="Décrivez votre salle..."
                          value={description}
                          onChangeText={setDescription}
                          multiline
                          textContentType="oneTimeCode"
                          autoComplete="off"
                        />
                      </View>
                      <TouchableOpacity style={styles.mainButton} onPress={validateStep4}>
                        <Text style={styles.mainButtonText}>Suivant</Text>
                        <View style={styles.btnIconBg}>
                          <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                        </View>
                      </TouchableOpacity>
                    </>
                  )}
                  {step === 5 && (
                    <>
                      <Text style={styles.label}>L'Équipe</Text>
                      <CoachBuilder coaches={coaches} onAdd={addCoach} onDelete={removeCoach} />
                      <TouchableOpacity style={styles.mainButton} onPress={validateStep5}>
                        <Text style={styles.mainButtonText}>Suivant</Text>
                        <View style={styles.btnIconBg}>
                          <ChevronRight color="#FFF" size={16} strokeWidth={3} />
                        </View>
                      </TouchableOpacity>
                    </>
                  )}

                  {/* STEP 6 : PRICING */}
                  {step === 6 && (
                    <>
                      <B2BPricingCard
                        id="interaction"
                        title="Interaction"
                        price="39€ /mois"
                        subtitle="Visibilité essentielle"
                        features={[
                          'Profil salle complet',
                          'Présence sur la Map & Discover',
                          'Messagerie & Feed Social',
                        ]}
                      />
                      <B2BPricingCard
                        id="partner_plus"
                        title="Partner +"
                        price="69€ /mois"
                        subtitle="Acquisition & Réseau"
                        recommended={true}
                        features={[
                          'Tout Interaction',
                          'Intégration offre Membership',
                          'Statistiques de fréquentation',
                          'Visibilité Prioritaire',
                        ]}
                      />
                      <B2BPricingCard
                        id="stats_pro"
                        title="Stats Pro"
                        price="119€ /mois"
                        subtitle="Pilotage complet"
                        features={[
                          'Tout Partner +',
                          'Dashboard Analytics Pro',
                          'Analyse rétention & créneaux',
                          'Export données',
                        ]}
                      />

                      <TouchableOpacity
                        style={styles.mainButton}
                        onPress={handleRegister}
                        disabled={loading}
                      >
                        {loading ? (
                          <ActivityIndicator color="#000" />
                        ) : (
                          <>
                            <Text style={styles.mainButtonText}>Payer et Valider</Text>
                            <View style={styles.btnIconBg}>
                              <CheckCircle color="#FFF" size={16} strokeWidth={3} />
                            </View>
                          </>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </Animated.View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>

          {/* MODALE DE RECHERCHE D'ADRESSE */}
          <Modal
            visible={showAddressModal}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={() => setShowAddressModal(false)}
          >
            <View style={styles.addressModal}>
              <View style={styles.addressModalHeader}>
                <Text style={styles.addressModalTitle}>Rechercher une adresse</Text>
                <TouchableOpacity
                  onPress={() => setShowAddressModal(false)}
                  style={styles.closeBtn}
                >
                  <X size={24} color="#FFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.addressSearchBox}>
                <MapPin size={20} color="#34C759" />
                <TextInput
                  autoFocus
                  style={styles.addressSearchInput}
                  placeholder="Tapez le nom de la rue..."
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  value={address}
                  onChangeText={fetchAddressSuggestions}
                  textContentType="oneTimeCode"
                  autoComplete="off"
                />
                {isSearchingAddress && <ActivityIndicator size="small" color="#34C759" />}
              </View>

              <View style={styles.resultHeader}>
                <Text style={styles.resultHeaderText}>RÉSULTATS DE RECHERCHE</Text>
                <View style={styles.headerLine} />
              </View>

              <FlatList
                data={addressSuggestions}
                keyExtractor={(_, i) => i.toString()}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.addressSuggestionItem}
                    onPress={() => selectAddress(item)}
                  >
                    <View style={styles.addressIconCircle}>
                      <MapPin size={18} color="#FFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.addressLabelText}>{item.properties.label}</Text>
                      <Text style={styles.addressCityText}>
                        {item.properties.postcode} {item.properties.city}
                      </Text>
                    </View>
                    <ChevronRight size={18} color="rgba(255,255,255,0.2)" />
                  </TouchableOpacity>
                )}
              />
            </View>
          </Modal>
        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  headerContainer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 20 },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 20,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', backgroundColor: '#34C759', borderRadius: 2 },
  bigTitle: { fontSize: 32, fontWeight: '800', color: '#FFF' },
  subTitle: { fontSize: 15, color: 'rgba(255,255,255,0.5)', marginTop: 5 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 80 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  iconWrapper: {
    width: 50,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.05)',
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: '#FFF',
    fontSize: 16,
    paddingHorizontal: 15,
    fontWeight: '500',
  },
  rightIconWrapper: { width: 50, height: '100%', justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 12, width: '100%' },
  label: { color: '#FFF', fontSize: 16, fontWeight: '600', marginBottom: 10, marginLeft: 4 },
  cardSection: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  rowInputs: { flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'center' },
  textInputSimple: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    paddingHorizontal: 16,
    color: '#FFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  listContainer: { marginTop: 15, gap: 10 },
  miniInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 10,
  },
  miniInputText: { flex: 1, marginLeft: 10, color: '#FFF', fontSize: 14 },
  fullWidthAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#34C759',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 5,
  },
  addBtnText: { color: '#000', fontWeight: '800', fontSize: 14 },
  mainButton: {
    backgroundColor: '#34C759',
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 25,
  },
  mainButtonText: { color: '#000', fontSize: 18, fontWeight: '700' },
  btnIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  chipActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  chipText: { color: 'rgba(255,255,255,0.6)', fontWeight: '500' },
  chipTextActive: { color: '#000', fontWeight: '700' },
  sectionLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  catCard: {
    width: 110,
    height: 95,
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 6,
    marginRight: 10,
  },
  catCardActive: { borderColor: '#34C759', backgroundColor: 'rgba(52, 199, 89, 0.1)' },
  catIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  catIconCircleActive: { backgroundColor: '#34C759' },
  catText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  catTextActive: { color: '#FFF', fontWeight: '800' },
  subCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginRight: 10,
  },
  subCardActive: { backgroundColor: '#34C759' },
  subText: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  subTextActive: { color: '#000', fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#121212',
    borderRadius: 30,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    width: width * 0.9,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 25,
    paddingHorizontal: 5,
  },
  fixedHeaderIcon: {
    position: 'absolute',
    left: 0,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  modalTitleCentered: {
    flex: 1,
    color: '#FFF',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  modalIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: { color: '#FFF', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  modalSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 25,
  },
  pricingInputsBox: { gap: 15, marginBottom: 25 },
  priceInputGroup: { gap: 8 },
  priceInputLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  priceInputWrapperModal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    paddingHorizontal: 15,
    height: 52,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  priceInputModal: { flex: 1, color: '#FFF', fontSize: 18, fontWeight: '700' },
  currencyModal: { color: '#34C759', fontWeight: '800', fontSize: 18 },
  saveModalBtn: {
    backgroundColor: '#FFF',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  saveModalText: { color: '#000', fontWeight: '800', fontSize: 16 },
  daysScroll: { paddingBottom: 20, gap: 10 },
  dayChipModal: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  dayChipActiveModal: { backgroundColor: '#34C759', borderColor: '#34C759' },
  dayTextModal: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '700' },
  dayTextActiveModal: { color: '#000' },
  planningFormCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 15,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  timePickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 12,
    borderRadius: 12,
  },
  timePickerText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  activityInputModal: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12,
    padding: 12,
    color: '#FFF',
    marginTop: 10,
    fontSize: 14,
  },
  addSessionBtnModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#34C759',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 15,
  },
  addSessionTextModal: { color: '#000', fontWeight: '800', fontSize: 13 },
  listHeaderLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  sessionsListModal: { marginBottom: 20, flex: 1 },
  sessionItemModal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
  },
  sessionTimeBadge: {
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  sessionTimeText: {
    color: '#34C759',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  sessionActivityText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  sessionHoursText: { color: 'rgba(255,255,255,0.4)', fontSize: 12 },
  emptySessionsText: {
    color: 'rgba(255,255,255,0.2)',
    textAlign: 'center',
    fontSize: 13,
    fontStyle: 'italic',
    marginVertical: 20,
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
    position: 'absolute',
    top: 5,
    right: 5,
  },
  scrollCategoryContent: { gap: 2, paddingBottom: 4 },
  scrollSubContent: { gap: 0.001 },
  addressModal: { flex: 1, backgroundColor: '#121212' },
  addressModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  addressModalTitle: { fontSize: 20, fontWeight: '800', color: '#FFF' },
  closeBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20 },
  addressSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    margin: 20,
    paddingHorizontal: 16,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#34C759',
  },
  addressSearchInput: { flex: 1, color: '#FFF', fontSize: 16, marginLeft: 12 },
  addressSuggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    gap: 15,
  },
  addressIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addressLabelText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  addressCityText: { color: 'rgba(255,255,255,0.4)', fontSize: 13, marginTop: 2 },
  resultHeader: { paddingHorizontal: 24, marginBottom: 15 },
  resultHeaderText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  headerLine: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginTop: 8 },
  miniLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 10,
    letterSpacing: 1,
  },
  dayToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  dayLabelText: { color: 'rgba(255,255,255,0.5)', fontSize: 14 },
  hourRowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  hourInputsRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniTimeBtn: { padding: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 5 },
  miniTimeText: { color: '#34C759', fontSize: 12 },
  closedText: { color: '#FF453A', fontSize: 12 },
  coachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 12,
    marginBottom: 5,
  },
  coachAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#000', fontWeight: '800' },
  coachInfo: { flex: 1, marginLeft: 12 },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 15,
    borderRadius: 18,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  offerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  listTitle: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  listSub: { color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 2 },
  deleteCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  actionPillText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34C759',
    position: 'absolute',
    top: 8,
    right: 12,
  },
  pickerModalContent: {
    backgroundColor: '#1C1C1E',
    width: width * 0.85,
    borderRadius: 24,
    overflow: 'hidden',
    paddingBottom: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  pickerTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  pickerItem: {
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  pickerItemText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
  counterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  counterInfo: { flex: 1 },
  counterLabel: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  counterSub: { color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 2 },
  counterControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  counterBtnActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  counterValueWrapper: { minWidth: 24, alignItems: 'center' },
  counterValue: { color: '#FFF', fontSize: 18, fontWeight: '800' },

  // B2B Pricing Styles
  b2bCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 15,
  },
  b2bCardActive: { borderColor: '#34C759', backgroundColor: 'rgba(52, 199, 89, 0.05)' },
  b2bBadge: {
    position: 'absolute',
    top: -10,
    right: 20,
    backgroundColor: '#34C759',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  b2bBadgeText: { color: '#000', fontSize: 10, fontWeight: '800' },
  b2bHeader: {
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  b2bHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  b2bTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  b2bPrice: { color: '#34C759', fontSize: 22, fontWeight: '700', marginVertical: 4 },
  b2bSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 13 },
  b2bFeatures: { gap: 8 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioActive: { borderColor: '#34C759' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#34C759' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { fontSize: 13, flex: 1 },
});