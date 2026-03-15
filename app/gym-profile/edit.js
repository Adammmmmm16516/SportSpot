import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  Save,
  User,
  Clock,
  DollarSign,
  MapPin,
  FileText,
  Plus,
  Trash2,
  Dumbbell,
  Users,
  Trophy,
  Wind,
  Waves,
  Music,
  Mountain,
  Swords,
  Phone,
  Mail,
  Award,
  Minus,
  ChevronDown,
  ChevronRight,
  Camera,
  Image as ImageIcon,
} from 'lucide-react-native';
import React, { useState, useEffect } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  Switch,
  Platform,
  UIManager,
  Dimensions,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { auth, db, storage } from '../../src/config/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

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

const DAYS = [
  { key: 'monday', label: 'Lundi' },
  { key: 'tuesday', label: 'Mardi' },
  { key: 'wednesday', label: 'Mercredi' },
  { key: 'thursday', label: 'Jeudi' },
  { key: 'friday', label: 'Vendredi' },
  { key: 'saturday', label: 'Samedi' },
  { key: 'sunday', label: 'Dimanche' },
];

const generateTimeSlots = () => {
  const times = [];
  for (let i = 6; i < 24; i++) {
    const hour = i < 10 ? `0${i}` : i;
    times.push(`${hour}:00`);
    times.push(`${hour}:30`);
  }
  return times;
};
const TIME_SLOTS = generateTimeSlots();

const TimePickerModal = ({ visible, onClose, onSelect, title }) => (
  <Modal transparent visible={visible} animationType="fade">
    <TouchableOpacity style={styles.modalOverlay} onPress={onClose} activeOpacity={1}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>{title}</Text>
        <FlatList
          data={TIME_SLOTS}
          keyExtractor={(item) => item}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.modalItem}
              onPress={() => {
                onSelect(item);
                onClose();
              }}
            >
              <Text style={styles.modalItemText}>{item}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    </TouchableOpacity>
  </Modal>
);

const SectionTitle = ({ title }) => <Text style={styles.sectionTitle}>{title}</Text>;

const CoachBuilder = ({ coaches, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const handleAdd = () => {
    if (!name || !specialty) return Alert.alert('Incomplet', 'Nom et spécialité requis');
    onAdd({ id: Date.now().toString(), name, specialty });
    setName('');
    setSpecialty('');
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
          />
        </View>
        <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>Ajouter ce coach</Text>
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

const PlanningBuilder = ({ sessions, onAdd, onDelete }) => {
  const [selectedDay, setSelectedDay] = useState('Lundi');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [activity, setActivity] = useState('');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const handleAdd = () => {
    if (!start || !end || !activity)
      return Alert.alert('Incomplet', "Remplissez les heures et l'activité");
    onAdd({
      id: Date.now().toString(),
      day: selectedDay,
      startTime: start,
      endTime: end,
      activity,
    });
    setActivity('');
  };
  return (
    <View style={styles.cardSection}>
      <View style={styles.daysContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {DAYS.map((day) => (
            <TouchableOpacity
              key={day.key}
              style={[styles.dayChip, selectedDay === day.label && styles.dayChipActive]}
              onPress={() => setSelectedDay(day.label)}
            >
              <Text style={[styles.dayText, selectedDay === day.label && styles.dayTextActive]}>
                {day.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <View style={styles.rowInputs}>
        <TouchableOpacity style={styles.dropdownInput} onPress={() => setShowStartPicker(true)}>
          <Clock size={16} color={start ? '#FFF' : 'rgba(255,255,255,0.3)'} />
          <Text style={[styles.dropdownText, start && { color: '#FFF' }]}>{start || 'Début'}</Text>
          <ChevronDown size={14} color="rgba(255,255,255,0.3)" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.dropdownInput} onPress={() => setShowEndPicker(true)}>
          <Clock size={16} color={end ? '#FFF' : 'rgba(255,255,255,0.3)'} />
          <Text style={[styles.dropdownText, end && { color: '#FFF' }]}>{end || 'Fin'}</Text>
          <ChevronDown size={14} color="rgba(255,255,255,0.3)" />
        </TouchableOpacity>
      </View>
      <View style={styles.rowInputs}>
        <TextInput
          style={styles.textInputSimple}
          placeholder="Activité"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={activity}
          onChangeText={setActivity}
        />
        <TouchableOpacity style={styles.addButtonSquare} onPress={handleAdd}>
          <Plus size={18} color="#000" strokeWidth={3} />
        </TouchableOpacity>
      </View>
      {sessions.length > 0 && (
        <View style={styles.listContainer}>
          {sessions.map((item) => (
            <View key={item.id} style={styles.listItem}>
              <View style={styles.listContent}>
                <View style={styles.dayTag}>
                  <Text style={styles.dayTagText}>{item.day.slice(0, 3)}</Text>
                </View>
                <View>
                  <Text style={styles.listTitle}>{item.activity}</Text>
                  <Text style={styles.listSub}>
                    {item.startTime} - {item.endTime}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => onDelete(item.id)}>
                <Trash2 size={18} color="#FF453A" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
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
    </View>
  );
};

const CustomOfferBuilder = ({ offers, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [type, setType] = useState('individual');
  const handleAdd = () => {
    if (!name || !price) return Alert.alert('Incomplet', 'Nom et prix requis');
    onAdd({ id: Date.now().toString(), name, price, type });
    setName('');
    setPrice('');
  };
  return (
    <View style={styles.cardSection}>
      <View style={styles.segmentedControl}>
        <TouchableOpacity
          style={[styles.segmentBtn, type === 'individual' && styles.segmentBtnActive]}
          onPress={() => setType('individual')}
        >
          <User size={16} color={type === 'individual' ? '#000' : 'rgba(255,255,255,0.5)'} />
          <Text style={[styles.segmentText, type === 'individual' && styles.segmentTextActive]}>
            Individuel
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, type === 'group' && styles.segmentBtnActive]}
          onPress={() => setType('group')}
        >
          <Users size={16} color={type === 'group' ? '#000' : 'rgba(255,255,255,0.5)'} />
          <Text style={[styles.segmentText, type === 'group' && styles.segmentTextActive]}>
            Groupe
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.rowInputs}>
        <TextInput
          style={[styles.textInputSimple, { flex: 2.5 }]}
          placeholder="Nom offre"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={name}
          onChangeText={setName}
        />
        <View style={styles.priceInputRowWrapper}>
          <TextInput
            style={styles.priceInputCore}
            placeholder="Prix"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
          />
          <Text style={styles.currencyInRow}>€</Text>
        </View>
        <TouchableOpacity style={styles.addButtonSquare} onPress={handleAdd}>
          <Plus size={18} color="#000" strokeWidth={3} />
        </TouchableOpacity>
      </View>
      {offers.length > 0 && (
        <View style={styles.listContainer}>
          {offers.map((item) => (
            <View key={item.id} style={styles.listItem}>
              <View style={styles.listContent}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: item.type === 'individual' ? '#34C759' : '#FF9F0A' },
                  ]}
                />
                <Text style={styles.listTitle}>{item.name}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={styles.listPrice}>{item.price}€</Text>
                <TouchableOpacity onPress={() => onDelete(item.id)}>
                  <Trash2 size={18} color="#FF453A" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const AmenitySelector = ({ selected = [], onToggle }) => {
  const amenitiesList = [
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
      {amenitiesList.map((item) => (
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

const SportSelector = ({ selected = [], onToggle }) => {
  const allSports = SPORTS_DATA.flatMap((cat) => cat.subSports);
  return (
    <View style={styles.chipsContainer}>
      {allSports.slice(0, 20).map((sport) => (
        <TouchableOpacity
          key={sport}
          style={[styles.chip, selected.includes(sport) && styles.chipActive]}
          onPress={() => onToggle(sport)}
        >
          <Text style={[styles.chipText, selected.includes(sport) && styles.chipTextActive]}>
            {sport}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export default function EditGymProfile() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [gymName, setGymName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState(null);

  const [disciplines, setDisciplines] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [hours, setHours] = useState({});
  const [planning, setPlanning] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [customOffers, setCustomOffers] = useState([]);
  const [pricing, setPricing] = useState({
    session: { enabled: false, price: '' },
    month: { enabled: true, price: '' },
    year: { enabled: false, price: '' },
  });

  useEffect(() => {
    const load = async () => {
      const user = auth.currentUser;
      if (!user) return;
      const docSnap = await getDoc(doc(db, 'gyms', user.uid));
      if (docSnap.exists()) {
        const d = docSnap.data();
        setGymName(d.gymName || '');
        setPhone(d.phone || '');
        setAddress(d.address || '');
        setCity(d.city || '');
        setZip(d.zip || '');
        setDescription(d.description || '');
        setLogoUrl(d.logoUrl || null);
        setDisciplines(d.disciplines || []);
        setAmenities(d.amenities || []);
        setCoaches(d.coaches || []);
        setPlanning(d.planning || []);
        setCustomOffers(d.customOffers || []);

        if (d.pricing) {
          setPricing({
            session: d.pricing.session || { enabled: false, price: '' },
            month: d.pricing.month || { enabled: true, price: '' },
            year: d.pricing.year || { enabled: false, price: '' },
          });
        }

        const initHours = {};
        DAYS.forEach((day) => {
          initHours[day.key] = d.openingHours?.[day.key] || {
            isOpen: true,
            open: '09:00',
            close: '22:00',
          };
        });
        setHours(initHours);
      }
      setLoading(false);
    };
    load();
  }, []);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission refusée', 'Accès requis.');

    // Correction du warning Deprecated MediaTypeOptions
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) uploadImage(result.assets[0].uri);
  };

  const uploadImage = async (uri) => {
    setUploading(true);
    try {
      const response = await fetch(uri);
      const blob = await response.blob();

      // ref(storage, ...) fonctionnera car storage est importé et exporté
      const fileRef = ref(storage, `gyms/${auth.currentUser.uid}/logo.jpg`);
      await uploadBytes(fileRef, blob);
      const url = await getDownloadURL(fileRef);

      setLogoUrl(url);
      await updateDoc(doc(db, 'gyms', auth.currentUser.uid), { logoUrl: url });
      Alert.alert('Succès', 'Photo mise à jour !');
    } catch (e) {
      console.error(e);
      Alert.alert('Erreur', 'Upload échoué. Vérifiez votre configuration Storage.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'gyms', auth.currentUser.uid), {
        gymName,
        phone,
        address,
        city,
        zip,
        description,
        disciplines,
        amenities,
        coaches,
        planning,
        customOffers,
        pricing,
        openingHours: hours,
      });
      Alert.alert('Succès', 'Profil mis à jour !');
      router.back();
    } catch (e) {
      Alert.alert('Erreur', 'Sauvegarde impossible.');
    } finally {
      setSaving(false);
    }
  };

  const updatePricing = (type, field, val) =>
    setPricing((prev) => ({ ...prev, [type]: { ...prev[type], [field]: val } }));
  const updateDay = (key, field, val) =>
    setHours((prev) => ({ ...prev, [key]: { ...prev[key], [field]: val } }));
  const toggleDiscipline = (s) =>
    setDisciplines((prev) => (prev.includes(s) ? prev.filter((i) => i !== s) : [...prev, s]));
  const toggleAmenity = (s) =>
    setAmenities((prev) => (prev.includes(s) ? prev.filter((i) => i !== s) : [...prev, s]));

  if (loading)
    return (
      <View style={styles.container}>
        <ActivityIndicator color="#34C759" style={{ marginTop: 50 }} />
      </View>
    );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#050505', '#121212', '#1E1E1E']}
        style={StyleSheet.absoluteFillObject}
      />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft color="#FFF" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Modifier mon Profil</Text>
          <TouchableOpacity style={styles.saveIconBtn} onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <Save size={20} color="#000" />
            )}
          </TouchableOpacity>
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.photoSection}>
            <TouchableOpacity
              style={styles.photoContainer}
              onPress={pickImage}
              disabled={uploading}
            >
              {logoUrl ? (
                <Image source={{ uri: logoUrl }} style={styles.logoImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <ImageIcon size={30} color="rgba(255,255,255,0.2)" />
                </View>
              )}
              {uploading ? (
                <View style={styles.uploadOverlay}>
                  <ActivityIndicator color="#34C759" />
                </View>
              ) : (
                <View style={styles.cameraBtn}>
                  <Camera size={14} color="#000" />
                </View>
              )}
            </TouchableOpacity>
            <Text style={styles.photoLabel}>Photo de la salle</Text>
          </View>
          <SectionTitle title="Identité & Localisation" />
          <View style={styles.inputContainer}>
            <View style={styles.iconWrapper}>
              <Dumbbell size={20} color="rgba(255,255,255,0.4)" />
            </View>
            <TextInput
              style={styles.textInput}
              value={gymName}
              onChangeText={setGymName}
              placeholder="Nom"
              placeholderTextColor="#555"
            />
          </View>
          <View style={{ height: 10 }} />
          <View style={styles.inputContainer}>
            <View style={styles.iconWrapper}>
              <Phone size={20} color="rgba(255,255,255,0.4)" />
            </View>
            <TextInput
              style={styles.textInput}
              value={phone}
              onChangeText={setPhone}
              placeholder="Téléphone"
              placeholderTextColor="#555"
            />
          </View>
          <View style={{ height: 10 }} />
          <View style={styles.inputContainer}>
            <View style={styles.iconWrapper}>
              <MapPin size={20} color="rgba(255,255,255,0.4)" />
            </View>
            <TextInput
              style={styles.textInput}
              value={address}
              onChangeText={setAddress}
              placeholder="Adresse"
              placeholderTextColor="#555"
            />
          </View>
          <View style={{ height: 10 }} />
          <View style={styles.row}>
            <View style={[styles.inputContainer, { flex: 1 }]}>
              <TextInput
                style={[styles.textInput, { paddingLeft: 15 }]}
                value={city}
                onChangeText={setCity}
                placeholder="Ville"
                placeholderTextColor="#555"
              />
            </View>
            <View style={[styles.inputContainer, { width: 100 }]}>
              <TextInput
                style={[styles.textInput, { paddingLeft: 15 }]}
                value={zip}
                onChangeText={setZip}
                placeholder="CP"
                placeholderTextColor="#555"
              />
            </View>
          </View>
          <View style={{ height: 10 }} />
          <View style={[styles.inputContainer, { height: 100, alignItems: 'flex-start' }]}>
            <View style={[styles.iconWrapper, { height: 50 }]}>
              <FileText size={20} color="rgba(255,255,255,0.4)" />
            </View>
            <TextInput
              style={[styles.textInput, { height: 100, paddingTop: 15 }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Description..."
              placeholderTextColor="#555"
              multiline
            />
          </View>

          <SectionTitle title="Horaires d'Ouverture" />
          <View style={styles.cardSection}>
            {DAYS.map((day) => {
              const d = hours[day.key] || { isOpen: false };
              return (
                <View key={day.key} style={{ marginBottom: 10 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginBottom: 5,
                    }}
                  >
                    <Text style={{ color: '#FFF', fontWeight: '600' }}>{day.label}</Text>
                    <Switch
                      trackColor={{ false: '#333', true: '#34C75940' }}
                      thumbColor={d.isOpen ? '#34C759' : '#f4f3f4'}
                      value={d.isOpen}
                      onValueChange={(v) => updateDay(day.key, 'isOpen', v)}
                    />
                  </View>
                  {d.isOpen && (
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <TextInput
                        style={styles.miniTimeInput}
                        value={d.open}
                        onChangeText={(t) => updateDay(day.key, 'open', t)}
                      />
                      <Text style={{ color: '#FFF' }}>à</Text>
                      <TextInput
                        style={styles.miniTimeInput}
                        value={d.close}
                        onChangeText={(t) => updateDay(day.key, 'close', t)}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <SectionTitle title="Planning des Cours" />
          <PlanningBuilder
            sessions={planning}
            onAdd={(s) => setPlanning([...planning, s])}
            onDelete={(id) => setPlanning(planning.filter((p) => p.id !== id))}
          />

          <SectionTitle title="L'Équipe" />
          <CoachBuilder
            coaches={coaches}
            onAdd={(c) => setCoaches([...coaches, c])}
            onDelete={(id) => setCoaches(coaches.filter((c) => c.id !== id))}
          />

          <SectionTitle title="Abonnements & Offres" />
          <View style={styles.cardSection}>
            {['session', 'month', 'year'].map((t) => (
              <View key={t} style={styles.priceRow}>
                <TouchableOpacity
                  onPress={() => updatePricing(t, 'enabled', !pricing[t].enabled)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <View style={[styles.checkbox, pricing[t].enabled && styles.checkboxActive]}>
                    {pricing[t].enabled && <Check size={12} color="#000" />}
                  </View>
                  <Text style={styles.priceLabel}>
                    {t === 'session' ? 'Séance' : t === 'month' ? 'Mois' : 'Année'}
                  </Text>
                </TouchableOpacity>
                {pricing[t].enabled && (
                  <View style={styles.priceInputWrapper}>
                    <TextInput
                      style={styles.priceInput}
                      value={pricing[t].price}
                      onChangeText={(val) => updatePricing(t, 'price', val)}
                      placeholder="0"
                      placeholderTextColor="#555"
                      keyboardType="numeric"
                    />
                    <Text style={styles.currency}>€</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
          <View style={{ marginTop: 15 }}>
            <CustomOfferBuilder
              offers={customOffers}
              onAdd={(o) => setCustomOffers([...customOffers, o])}
              onDelete={(id) => setCustomOffers(customOffers.filter((o) => o.id !== id))}
            />
          </View>

          <SectionTitle title="Services & Disciplines" />
          <AmenitySelector selected={amenities} onToggle={toggleAmenity} />
          <View style={{ height: 15 }} />
          <SportSelector selected={disciplines} onToggle={toggleDiscipline} />
          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  scrollContent: { padding: 20 },
  sectionTitle: {
    color: '#34C759',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 30,
    marginBottom: 15,
    letterSpacing: 1,
  },
  photoSection: { alignItems: 'center', marginBottom: 30 },
  photoContainer: {
    width: 100,
    height: 100,
    borderRadius: 20,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  logoImage: { width: '100%', height: '100%' },
  photoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  photoLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 10, fontWeight: '600' },
  uploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  row: { flexDirection: 'row', gap: 12, width: '100%' },
  cardSection: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  inputStack: { gap: 10 },
  miniInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  miniInputText: { flex: 1, marginLeft: 10, color: '#FFF', fontSize: 14 },
  fullWidthAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#34C759',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 5,
  },
  addBtnText: { color: '#000', fontWeight: '700', fontSize: 14 },
  listContainer: { marginTop: 12, gap: 8 },
  coachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 16,
    justifyContent: 'space-between',
  },
  coachAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#34C759', fontWeight: '800', fontSize: 16 },
  coachInfo: { flex: 1, marginLeft: 12 },
  listTitle: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  listSub: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  daysContainer: { marginBottom: 16 },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#2C2C2E',
  },
  dayChipActive: { backgroundColor: '#34C759' },
  dayText: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '600' },
  dayTextActive: { color: '#000', fontWeight: '700' },
  rowInputs: { flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'center', height: 44 },
  dropdownInput: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  dropdownText: { color: 'rgba(255,255,255,0.3)', fontSize: 14, fontWeight: '500' },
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
  addButtonSquare: {
    width: 38,
    height: 38,
    backgroundColor: '#34C759',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 14,
  },
  listContent: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  dayTag: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dayTagText: { color: '#FFF', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
  },
  segmentBtnActive: { backgroundColor: '#34C759' },
  segmentText: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '600' },
  segmentTextActive: { color: '#000', fontWeight: '700' },
  priceInputRowWrapper: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  priceInputCore: { flex: 1, color: '#FFF', fontSize: 14, fontWeight: '600' },
  currencyInRow: { color: '#34C759', fontWeight: '700', marginLeft: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  listPrice: { color: '#34C759', fontWeight: '700', fontSize: 15 },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  priceLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 15, fontWeight: '500' },
  priceInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
    minWidth: 80,
    justifyContent: 'flex-end',
  },
  priceInput: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
    paddingRight: 4,
    flex: 1,
  },
  currency: { color: '#34C759', fontWeight: '700' },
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
  miniTimeInput: {
    backgroundColor: '#000',
    color: '#FFF',
    width: 70,
    textAlign: 'center',
    borderRadius: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    fontSize: 14,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: width * 0.8,
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    maxHeight: 400,
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  modalItemText: { color: 'rgba(255,255,255,0.8)', fontSize: 16, textAlign: 'center' },
});
