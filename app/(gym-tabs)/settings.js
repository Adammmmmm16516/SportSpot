/* ========================= app/(gym-tabs)/settings.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import {
  User, Bell, Shield, LogOut, ChevronRight, CircleHelp, CreditCard, MapPin, 
  Settings as SettingsIcon, FileText, Upload, Trash2, Dumbbell, Star, ShoppingBag, 
  Plus, X, Clock, Calendar, Banknote, Tag, Timer, Award, Check, Minus, LayoutGrid, 
  Camera, Shirt, Zap, Watch, Package, CheckCircle, UserPlus, MessageSquare, 
  CalendarCheck, Eye, Ticket, AlertCircle
} from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import {
  StatusBar, StyleSheet, Text, TouchableOpacity, View, ScrollView, Alert, 
  ActivityIndicator, Image, Modal, Dimensions, TextInput, KeyboardAvoidingView, 
  Platform, FlatList, Switch, Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { auth, db } from '../../src/config/firebase';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { theme } from '../../src/theme/theme';
import { uploadImageToFirebase } from '../../src/utils/uploadHelper';
import { 
  updateGymProfile, updateNotificationSettings, updateSubscriptionPlan, 
  addMerchItem, removeMerchItem, addRegistrationDocument, removeRegistrationDocument 
} from '../../src/services/gymSettingsService';

const { width, height } = Dimensions.get('window');

// ==================================================================================
// 1. COMPOSANTS UTILITAIRES
// ==================================================================================

const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '255, 255, 255';
};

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
          <TouchableOpacity onPress={onClose}><X size={20} color={theme.colors.textDim} /></TouchableOpacity>
        </View>
        <View style={{ height: 250 }}>
          <FlatList
            data={TIME_SLOTS}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.pickerItem} onPress={() => { onSelect(item); onClose(); }}>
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
      <TouchableOpacity style={styles.counterBtn} onPress={() => onChange(Math.max(0, count - 1))} activeOpacity={0.7}>
        <Minus size={20} color={theme.colors.text} />
      </TouchableOpacity>
      <View style={styles.counterValueWrapper}>
        <Text style={styles.counterValue}>{count}</Text>
      </View>
      <TouchableOpacity style={[styles.counterBtn, styles.counterBtnActive]} onPress={() => onChange(count + 1)} activeOpacity={0.7}>
        <Plus size={20} color={theme.colors.background} />
      </TouchableOpacity>
    </View>
  </View>
);

const HoursBuilder = ({ hours, onUpdate }) => {
  const days = [
    { key: 'monday', label: 'Lundi' }, { key: 'tuesday', label: 'Mardi' },
    { key: 'wednesday', label: 'Mercredi' }, { key: 'thursday', label: 'Jeudi' },
    { key: 'friday', label: 'Vendredi' }, { key: 'saturday', label: 'Samedi' },
    { key: 'sunday', label: 'Dimanche' },
  ];
  const [activePicker, setActivePicker] = useState(null);

  if (!hours) return null;

  return (
    <View style={styles.cardSection}>
      {days.map((day) => (
        <View key={day.key} style={styles.hourRowItem}>
          <TouchableOpacity style={styles.dayToggle} onPress={() => onUpdate(day.key, 'isOpen', !hours[day.key]?.isOpen)}>
            <View style={[styles.checkbox, hours[day.key]?.isOpen && styles.checkboxActive]}>
              {hours[day.key]?.isOpen && <Check size={12} color={theme.colors.background} strokeWidth={4} />}
            </View>
            <Text style={[styles.dayLabelText, hours[day.key]?.isOpen && { color: theme.colors.text }]}>{day.label}</Text>
          </TouchableOpacity>
          {hours[day.key]?.isOpen ? (
            <View style={styles.hourInputsRow}>
              <TouchableOpacity onPress={() => setActivePicker({ day: day.key, type: 'open' })} style={styles.miniTimeBtn}>
                <Text style={styles.miniTimeText}>{hours[day.key].open}</Text>
              </TouchableOpacity>
              <Text style={{ color: theme.colors.textLight }}>-</Text>
              <TouchableOpacity onPress={() => setActivePicker({ day: day.key, type: 'close' })} style={styles.miniTimeBtn}>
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

// ==================================================================================
// 2. BUILDERS
// ==================================================================================

const CoachBuilder = ({ coaches, onAdd, onDelete }) => {
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (!result.canceled) {
      setUploading(true);
      try {
        const downloadUrl = await uploadImageToFirebase(result.assets[0].uri, 'coaches');
        if (downloadUrl && downloadUrl.startsWith('http')) setImage(downloadUrl);
        else throw new Error('URL invalide');
      } catch (e) { Alert.alert('Erreur', 'Upload échoué. Vérifiez votre connexion.'); } 
      finally { setUploading(false); }
    }
  };

  const handleAdd = () => {
    if (!name || !specialty) return Alert.alert('Incomplet', 'Nom et spécialité requis');
    onAdd({ id: Date.now().toString(), name, specialty, image });
    setName(''); setSpecialty(''); setImage(null);
  };

  return (
    <View style={styles.cardSection}>
      <View style={styles.coachFormRow}>
        <TouchableOpacity style={styles.coachPhotoPicker} onPress={pickImage} disabled={uploading}>
          {uploading ? <ActivityIndicator color={theme.colors.primary} /> : image ? <Image source={{ uri: image }} style={styles.coachPhotoPreview} /> : <Camera size={24} color={theme.colors.textLight} />}
          {!image && !uploading && <View style={styles.addPhotoBadge}><Plus size={10} color={theme.colors.background} /></View>}
        </TouchableOpacity>
        <View style={styles.inputStack}>
          <View style={styles.miniInput}>
            <User size={16} color={theme.colors.textDim} />
            <TextInput style={styles.miniInputText} placeholder="Nom du Coach" placeholderTextColor={theme.colors.textLight} value={name} onChangeText={setName} />
          </View>
          <View style={styles.miniInput}>
            <Award size={16} color={theme.colors.textDim} />
            <TextInput style={styles.miniInputText} placeholder="Spécialité" placeholderTextColor={theme.colors.textLight} value={specialty} onChangeText={setSpecialty} />
          </View>
        </View>
      </View>
      <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleAdd} disabled={uploading}>
        <Text style={styles.addBtnText}>Ajouter ce profil</Text>
        <Plus size={18} color={theme.colors.background} />
      </TouchableOpacity>
      {coaches.length > 0 && (
        <View style={styles.listContainer}>
          {coaches.map((item) => (
            <View key={item.id} style={styles.coachCard}>
              <View style={styles.coachAvatar}>
                {item.image ? <Image source={{ uri: item.image }} style={styles.coachAvatarImg} /> : <Text style={styles.avatarText}>{item.name.substring(0, 2).toUpperCase()}</Text>}
              </View>
              <View style={styles.coachInfo}>
                <Text style={styles.listTitle}>{item.name}</Text>
                <Text style={styles.listSub}>{item.specialty}</Text>
              </View>
              <TouchableOpacity onPress={() => onDelete(item.id)}><Trash2 size={18} color={theme.colors.danger} /></TouchableOpacity>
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
    setPlanning([...planning, { id: Date.now().toString(), day: selectedDay, startTime: start, endTime: end, activity }]);
    setActivity('');
  };

  const handleSaveOffer = () => {
    if (!name || (!prices.session && !prices.month && !prices.year)) return Alert.alert('Erreur', 'Nom et au moins un tarif requis');
    onAdd({ id: Date.now().toString(), name, prices, planning });
    setName(''); setPrices({ session: '', month: '', year: '' }); setPlanning([]);
  };

  return (
    <View style={styles.cardSection}>
      <Text style={styles.miniLabel}>NOUVELLE OFFRE DE COURS</Text>
      <View style={[styles.miniInput, { marginBottom: 15 }]}>
        <Tag size={16} color={theme.colors.primary} />
        <TextInput style={styles.miniInputText} placeholder="Nom" placeholderTextColor={theme.colors.textLight} value={name} onChangeText={setName} />
      </View>
      <View style={styles.rowInputs}>
        <TouchableOpacity style={styles.actionPillBtn} onPress={() => setShowPricingModal(true)}>
          <Banknote size={16} color={theme.colors.primary} />
          <Text style={styles.actionPillText}>Tarifs</Text>
          {(prices.session || prices.month || prices.year) && <View style={styles.activeDot} />}
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionPillBtn} onPress={() => setShowPlanningModal(true)}>
          <Calendar size={16} color={theme.colors.primary} />
          <Text style={styles.actionPillText}>Planning</Text>
          {planning.length > 0 && <View style={styles.activeDot} />}
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleSaveOffer}>
        <Text style={styles.addBtnText}>Enregistrer l'offre</Text>
        <Plus size={18} color={theme.colors.background} />
      </TouchableOpacity>
      {offers.length > 0 && (
        <View style={styles.listContainer}>
          {offers.map((o) => (
            <View key={o.id} style={styles.offerCard}>
              <View style={styles.offerIconBox}><Tag size={18} color={theme.colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{o.name}</Text>
                <Text style={styles.listSub}>{o.prices.month ? `${o.prices.month}€/m ` : ''}• {o.planning.length} cours</Text>
              </View>
              <TouchableOpacity onPress={() => onDelete(o.id)} style={styles.deleteCircle}><Trash2 size={16} color={theme.colors.danger} /></TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Pricing Modal */}
      <Modal visible={showPricingModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.premiumModal]}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalIconCircle}><Banknote size={24} color={theme.colors.primary} /></View>
              <Text style={styles.modalTitleCentered}>Tarification</Text>
            </View>
            <View style={styles.pricingInputsBox}>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>À L'UNITÉ</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput style={styles.priceInputModal} placeholder="0.00" keyboardType="numeric" value={prices.session} onChangeText={(t) => setPrices({ ...prices, session: t })} placeholderTextColor="#444" />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>MENSUEL</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput style={styles.priceInputModal} placeholder="0.00" keyboardType="numeric" value={prices.month} onChangeText={(t) => setPrices({ ...prices, month: t })} placeholderTextColor="#444" />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
              <View style={styles.priceInputGroup}>
                <Text style={styles.priceInputLabel}>ANNUEL</Text>
                <View style={styles.priceInputWrapperModal}>
                  <TextInput style={styles.priceInputModal} placeholder="0.00" keyboardType="numeric" value={prices.year} onChangeText={(t) => setPrices({ ...prices, year: t })} placeholderTextColor="#444" />
                  <Text style={styles.currencyModal}>€</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity style={styles.saveModalBtn} onPress={() => setShowPricingModal(false)}><Text style={styles.saveModalText}>Valider</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Planning Modal */}
      <Modal visible={showPlanningModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.premiumModal, { maxHeight: height * 0.85, flex: 1 }]}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.fixedHeaderIcon}><Calendar size={24} color={theme.colors.primary} /></View>
              <Text style={styles.modalTitleCentered}>Planning</Text>
            </View>
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysScroll}>
                {['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map((d) => (
                  <TouchableOpacity key={d} style={[styles.dayChipModal, selectedDay === d && styles.dayChipActiveModal]} onPress={() => setSelectedDay(d)}>
                    <Text style={[styles.dayTextModal, selectedDay === d && styles.dayTextActiveModal]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={styles.planningFormCard}>
                <View style={styles.rowInputs}>
                  <TouchableOpacity style={styles.timePickerBtn} onPress={() => setShowStartPicker(true)}><Clock size={14} color={theme.colors.primary} /><Text style={styles.timePickerText}>{start || 'Début'}</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.timePickerBtn} onPress={() => setShowEndPicker(true)}><Clock size={14} color={theme.colors.primary} /><Text style={styles.timePickerText}>{end || 'Fin'}</Text></TouchableOpacity>
                </View>
                <TextInput style={styles.activityInputModal} placeholder="Activité" placeholderTextColor="#444" value={activity} onChangeText={setActivity} />
                <TouchableOpacity style={styles.addSessionBtnModal} onPress={addSession}><Plus size={18} color={theme.colors.background} /><Text style={styles.addSessionTextModal}>Ajouter</Text></TouchableOpacity>
              </View>
            </View>
            <ScrollView style={styles.sessionsListModal} showsVerticalScrollIndicator={false}>
              {planning.map((p, i) => (
                <View key={i} style={styles.sessionItemModal}>
                  <View style={styles.sessionTimeBadge}><Text style={styles.sessionTimeText}>{p.day.slice(0, 3)}</Text></View>
                  <View style={{ flex: 1, marginLeft: 12 }}><Text style={styles.sessionActivityText}>{p.activity}</Text><Text style={styles.sessionHoursText}>{p.startTime} — {p.endTime}</Text></View>
                  <TouchableOpacity onPress={() => setPlanning(planning.filter((_, idx) => idx !== i))}><Trash2 size={16} color={theme.colors.danger} /></TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.saveModalBtn} onPress={() => setShowPlanningModal(false)}><Text style={styles.saveModalText}>Terminer</Text></TouchableOpacity>
          </View>
        </View>
        <TimePickerModal visible={showStartPicker} onClose={() => setShowStartPicker(false)} onSelect={setStart} title="Début" />
        <TimePickerModal visible={showEndPicker} onClose={() => setShowEndPicker(false)} onSelect={setEnd} title="Fin" />
      </Modal>
    </View>
  );
};

const CoachingBuilder = ({ coachingOffers, onAdd, onDelete }) => {
  const [name, setName] = useState(''); const [price, setPrice] = useState(''); const [duration, setDuration] = useState('');
  const handleAdd = () => {
    if (!name || !price || !duration) return Alert.alert('Erreur', 'Tous les champs sont requis');
    onAdd({ id: Date.now().toString(), name, price, duration });
    setName(''); setPrice(''); setDuration('');
  };
  return (
    <View style={styles.cardSection}>
      <Text style={styles.miniLabel}>SERVICE COACHING</Text>
      <View style={styles.miniInput}><User size={16} color={theme.colors.primary} /><TextInput style={styles.miniInputText} placeholder="Nom" placeholderTextColor={theme.colors.textLight} value={name} onChangeText={setName} /></View>
      <View style={styles.rowInputs}>
        <View style={[styles.miniInput, { flex: 1 }]}><Banknote size={14} color={theme.colors.primary} /><TextInput style={styles.miniInputText} placeholder="Prix €" keyboardType="numeric" value={price} onChangeText={setPrice} /></View>
        <View style={[styles.miniInput, { flex: 1 }]}><Timer size={14} color={theme.colors.primary} /><TextInput style={styles.miniInputText} placeholder="Durée (min)" keyboardType="numeric" value={duration} onChangeText={setDuration} /></View>
      </View>
      <TouchableOpacity style={styles.fullWidthAddBtn} onPress={handleAdd}><Text style={styles.addBtnText}>Ajouter le service</Text><Plus size={18} color={theme.colors.background} /></TouchableOpacity>
      {coachingOffers.length > 0 && (
        <View style={styles.listContainer}>
          {coachingOffers.map((c) => (
            <View key={c.id} style={styles.offerCard}>
              <View style={styles.offerIconBox}><Award size={18} color={theme.colors.primary} /></View>
              <View style={{ flex: 1 }}><Text style={styles.listTitle}>{c.name}</Text><Text style={styles.listSub}>{c.price}€ • {c.duration} minutes</Text></View>
              <TouchableOpacity onPress={() => onDelete(c.id)} style={styles.deleteCircle}><Trash2 size={16} color={theme.colors.danger} /></TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

// ==================================================================================
// 3. COMPOSANT PREMIUM : PARTNER+ BUILDER
// ==================================================================================

const PartnerOfferBuilder = ({ offer, onChange, gymOffers = [], gymCoaching = [] }) => {
  const hasOffers = gymOffers.length > 0 || gymCoaching.length > 0;
  const limit = offer.limit || 1;
  const frequency = offer.frequency || 'once';

  const FREQUENCIES = [
    { id: 'once', label: 'Une seule fois' }, { id: 'weekly', label: 'Par semaine' },
    { id: 'monthly', label: 'Par mois' }, { id: 'yearly', label: 'Par an' },
  ];

  const handleSelectOffer = (selectedId, type, itemName) => {
    let prefix = type === 'coaching' ? 'Coaching offert : ' : `${limit} Séance(s) offerte(s) : `;
    onChange({ ...offer, targetOfferId: selectedId, targetOfferType: type, name: `${prefix}${itemName}` });
  };

  return (
    <View style={styles.partnerConfigContainer}>
      <View style={styles.partnerConfigHeader}>
        <View style={styles.partnerBadge}><Star size={12} color={theme.colors.background} fill={theme.colors.background} /><Text style={styles.partnerBadgeText}>AVANTAGE PARTNER +</Text></View>
        <Text style={styles.partnerConfigTitle}>Configurez votre cadeau</Text>
        <Text style={styles.partnerConfigSub}>Offrez une séance d'essai gratuite sur l'une de vos formules existantes pour attirer les abonnés de l'app.</Text>
      </View>
      {!hasOffers ? (
        <View style={styles.emptyContainerSmall}><AlertCircle size={24} color={theme.colors.warning} style={{ marginBottom: 8 }} /><Text style={styles.emptyTextModal}>Vous devez d'abord créer au moins une offre classique ou de coaching dans l'onglet "OFFRES".</Text></View>
      ) : (
        <View style={{ gap: 0 }}>
          <Text style={styles.inputLabel}>1. CHOISISSEZ LE SERVICE OFFERT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 15 }}>
            {gymOffers.map((o) => (
              <TouchableOpacity key={o.id} style={[styles.offerSelectChip, offer.targetOfferId === o.id && styles.offerSelectChipActive]} onPress={() => handleSelectOffer(o.id, 'class', o.name)}>
                <Ticket size={14} color={offer.targetOfferId === o.id ? theme.colors.background : theme.colors.primary} />
                <Text style={[styles.offerSelectChipText, offer.targetOfferId === o.id && styles.offerSelectChipTextActive]}>{o.name}</Text>
              </TouchableOpacity>
            ))}
            {gymCoaching.map((c) => (
              <TouchableOpacity key={c.id} style={[styles.offerSelectChip, offer.targetOfferId === c.id && styles.offerSelectChipActive]} onPress={() => handleSelectOffer(c.id, 'coaching', c.name)}>
                <Award size={14} color={offer.targetOfferId === c.id ? theme.colors.background : theme.colors.warning} />
                <Text style={[styles.offerSelectChipText, offer.targetOfferId === c.id && styles.offerSelectChipTextActive]}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[styles.inputLabel, { marginTop: 15 }]}>2. NOMBRE DE SÉANCES</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 15 }}>
            <TouchableOpacity style={[styles.stockBtn, { width: 44, height: 44, borderRadius: 22 }]} onPress={() => onChange({ ...offer, limit: Math.max(1, limit - 1) })}><Minus size={20} color={theme.colors.text} /></TouchableOpacity>
            <Text style={{ color: theme.colors.text, fontSize: 24, fontWeight: '800', minWidth: 30, textAlign: 'center' }}>{limit}</Text>
            <TouchableOpacity style={[styles.stockBtn, styles.stockBtnPlus, { width: 44, height: 44, borderRadius: 22 }]} onPress={() => onChange({ ...offer, limit: limit + 1 })}><Plus size={20} color={theme.colors.background} /></TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>3. RÉCURRENCE</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 15 }}>
            {FREQUENCIES.map((f) => (
              <TouchableOpacity key={f.id} style={[styles.offerSelectChip, frequency === f.id && styles.offerSelectChipActive]} onPress={() => onChange({ ...offer, frequency: f.id })}>
                <Text style={[styles.offerSelectChipText, frequency === f.id && styles.offerSelectChipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[styles.inputLabel, { marginTop: 10 }]}>4. TITRE DE L'OFFRE (MODIFIABLE)</Text>
          <View style={styles.miniInput}><Tag size={16} color={theme.colors.primary} /><TextInput style={styles.miniInputText} placeholder="Ex: 1 Séance Gratuite..." placeholderTextColor={theme.colors.textLight} value={offer.name} onChangeText={(t) => onChange({ ...offer, name: t })} /></View>

          <Text style={[styles.inputLabel, { marginTop: 15 }]}>5. CONDITIONS D'UTILISATION</Text>
          <View style={[styles.miniInput, { height: 80, alignItems: 'flex-start', paddingTop: 12 }]}><FileText size={16} color={theme.colors.primary} style={{ marginTop: 2 }} /><TextInput style={[styles.miniInputText, { height: '100%', textAlignVertical: 'top' }]} placeholder="Ex: Valable uniquement pour les nouveaux clients..." placeholderTextColor={theme.colors.textLight} multiline value={offer.description} onChangeText={(t) => onChange({ ...offer, description: t })} /></View>
        </View>
      )}
    </View>
  );
};

// ==================================================================================
// 4. MODALES DE GESTION
// ==================================================================================

const NotificationsModal = ({ visible, onClose, currentSettings }) => {
  const [settings, setSettings] = useState({ newMember: true, messages: true, attendance: true });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (currentSettings) {
      setSettings({ newMember: currentSettings.newMember ?? true, messages: currentSettings.messages ?? true, attendance: currentSettings.attendance ?? true });
    }
  }, [currentSettings]);

  const toggleSetting = (key) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  const saveSettings = async () => {
    setLoading(true);
    try {
      await updateNotificationSettings(auth.currentUser.uid, settings);
      onClose();
    } catch (e) { Alert.alert('Erreur', 'Impossible de sauvegarder.'); } 
    finally { setLoading(false); }
  };

  const NotificationRow = ({ icon: Icon, label, subLabel, value, onToggleKey }) => (
    <View style={styles.notificationRow}>
      <View style={styles.notificationIconBox}><Icon size={20} color={theme.colors.text} /></View>
      <View style={{ flex: 1 }}><Text style={styles.notificationLabel}>{label}</Text><Text style={styles.notificationSub}>{subLabel}</Text></View>
      <Switch value={value} onValueChange={() => onToggleKey()} trackColor={{ false: '#333', true: theme.colors.primary }} thumbColor={theme.colors.text} />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { height: 'auto', paddingBottom: 40 }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Notifications</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}><X size={20} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <View style={{ gap: 20, marginBottom: 30 }}>
            <NotificationRow icon={UserPlus} label="Nouveaux Membres" subLabel="Alertes lors d'une nouvelle adhésion" value={settings.newMember} onToggleKey={() => toggleSetting('newMember')} />
            <NotificationRow icon={MessageSquare} label="Messages & Chat" subLabel="Nouveaux messages reçus" value={settings.messages} onToggleKey={() => toggleSetting('messages')} />
            <NotificationRow icon={CalendarCheck} label="Présences & Réservations" subLabel="Confirmations ou annulations de séance" value={settings.attendance} onToggleKey={() => toggleSetting('attendance')} />
          </View>
          <TouchableOpacity style={styles.saveBtn} onPress={saveSettings} disabled={loading}>
            {loading ? <ActivityIndicator color={theme.colors.background} /> : <Text style={styles.saveBtnText}>Enregistrer</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const SubscriptionModal = ({ visible, onClose, currentPlan, currentPartnerOffer, gymOffers = [], gymCoaching = [] }) => {
  const [selected, setSelected] = useState(currentPlan || 'interaction');
  const [partnerOffer, setPartnerOffer] = useState({ name: '', description: '', targetOfferId: null, targetOfferType: null, limit: 1, frequency: 'once' });
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (visible) {
      setSelected(currentPlan || 'interaction');
      if (currentPartnerOffer) setPartnerOffer(currentPartnerOffer);
      setStep(1);
    }
  }, [visible, currentPlan, currentPartnerOffer]);

  const handleSelect = (id) => { setSelected(id); if (id !== 'partner_plus' && step === 2) setStep(1); };

  const handleNext = async () => {
    if (selected === 'partner_plus' && step === 1) { setStep(2); return; }
    await updateSubscription();
  };

  const updateSubscription = async () => {
    if (selected === 'partner_plus') {
      if (!partnerOffer.name || !partnerOffer.description || !partnerOffer.targetOfferId) {
        Alert.alert('Configuration incomplète', 'Veuillez sélectionner un service et remplir la description.'); return;
      }
    }
    setLoading(true);
    try {
      await updateSubscriptionPlan(auth.currentUser.uid, selected, partnerOffer);
      Alert.alert('Félicitations', selected === 'partner_plus' ? 'Vous êtes Partner + ! Votre offre est activée.' : 'Votre abonnement a été mis à jour.');
      onClose();
    } catch (e) { Alert.alert('Erreur', "Impossible de changer l'offre."); } 
    finally { setLoading(false); }
  };

  const B2BPricingCard = ({ id, title, price, subtitle, features, badge, isPartner }) => (
    <TouchableOpacity style={[styles.b2bCard, selected === id && styles.b2bCardActive, isPartner && styles.b2bCardPartner]} onPress={() => handleSelect(id)} activeOpacity={0.9}>
      {badge && <View style={[styles.b2bBadge, isPartner && { backgroundColor: theme.colors.yellow }]}><Text style={[styles.b2bBadgeText, isPartner && { color: theme.colors.background }]}>{badge}</Text></View>}
      <View style={styles.b2bHeader}>
        <View style={styles.b2bHeaderTop}><Text style={styles.b2bTitle}>{title}</Text><View style={[styles.radioCircle, selected === id && styles.radioActive]}>{selected === id && <View style={styles.radioDot} />}</View></View>
        <Text style={styles.b2bPrice}>{price}</Text>
        <Text style={styles.b2bSubtitle}>{subtitle}</Text>
      </View>
      <View style={styles.b2bFeatures}>
        {features.map((feat, i) => (
          <View key={i} style={styles.featureRow}>
            <Check size={14} color={selected === id ? (isPartner ? theme.colors.yellow : theme.colors.primary) : 'gray'} />
            <Text style={[styles.featureText, { color: selected === id ? theme.colors.text : 'gray' }]}>{feat}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { height: '90%' }]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{step === 1 ? 'Choisir une formule' : 'Config. Partner +'}</Text>
              {step === 2 && <TouchableOpacity onPress={() => setStep(1)}><Text style={{ color: theme.colors.primary, marginTop: 4, fontWeight: '600' }}>Retour aux offres</Text></TouchableOpacity>}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}><X size={20} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
            {step === 1 ? (
              <>
                <B2BPricingCard id="interaction" title="Interaction" price="39€ /mois" subtitle="Visibilité Essentielle" features={['Profil salle public complet', 'Présence sur la Map & Discover', 'Messagerie & Feed Social']} />
                <B2BPricingCard id="partner_plus" title="PARTNER +" price="69€ /mois" subtitle="Stats Pro à prix réduit" badge="RECOMMANDÉ" isPartner={true} features={['⚡️ Tout le pack Stats Pro inclus', '📉 Tarif réduit (au lieu de 119€)', '🤝 Condition : Offrir un avantage aux abonnés']} />
                <B2BPricingCard id="stats_pro" title="Stats Pro" price="119€ /mois" subtitle="Pilotage sans contraintes" features={['Dashboard Analytics Complet', 'Gestion avancée des membres', "Aucune obligation d'offre gratuite"]} />
              </>
            ) : (
              <PartnerOfferBuilder offer={partnerOffer} onChange={setPartnerOffer} gymOffers={gymOffers} gymCoaching={gymCoaching} />
            )}
          </ScrollView>
          <View style={{ position: 'absolute', bottom: 34, left: 24, right: 24 }}>
            <TouchableOpacity style={[styles.saveBtn, selected === 'partner_plus' && { backgroundColor: theme.colors.yellow }]} onPress={handleNext} disabled={loading}>
              {loading ? <ActivityIndicator color={theme.colors.background} /> : <Text style={styles.saveBtnText}>{step === 1 && selected === 'partner_plus' ? "Configurer l'offre (Suivant)" : "Valider l'abonnement"}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const InfoGymModal = ({ visible, onClose, gymData }) => {
  const [activeTab, setActiveTab] = useState('offres');
  const [loading, setLoading] = useState(false);
  const [localOffres, setLocalOffres] = useState([]);
  const [localCoaching, setLocalCoaching] = useState([]);
  const [localHours, setLocalHours] = useState({});
  const [localCoaches, setLocalCoaches] = useState([]);
  const [localFreeTrials, setLocalFreeTrials] = useState(1);
  const [localLogo, setLocalLogo] = useState(null);
  const [localPhotos, setLocalPhotos] = useState([]);
  const [localPartnerOffer, setLocalPartnerOffer] = useState({ name: '', description: '', targetOfferId: null, targetOfferType: null, limit: 1, frequency: 'once' });

  useEffect(() => {
    if (gymData) {
      setLocalOffres(gymData.offers || []); setLocalCoaching(gymData.coachingOffers || []);
      setLocalHours(gymData.openingHours || {}); setLocalCoaches(gymData.coaches || []);
      setLocalFreeTrials(gymData.freeTrials !== undefined ? gymData.freeTrials : 1);
      setLocalLogo(gymData.logoUrl || null); setLocalPhotos(gymData.photos || []);
      if (gymData.partnerOffer) setLocalPartnerOffer(gymData.partnerOffer);
    }
  }, [gymData]);

  const pickLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled) {
      setLoading(true);
      try {
        const url = await uploadImageToFirebase(result.assets[0].uri, 'logos');
        if (url && url.startsWith('http')) setLocalLogo(url);
      } catch (e) { Alert.alert('Erreur', 'Upload logo échoué'); } 
      finally { setLoading(false); }
    }
  };

  const pickGymPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsMultipleSelection: true, quality: 0.8 });
    if (!result.canceled) {
      setLoading(true);
      try {
        const promises = result.assets.map((a) => uploadImageToFirebase(a.uri, 'gym_photos'));
        const urls = await Promise.all(promises);
        const validUrls = urls.filter((u) => u && u.startsWith('http'));
        setLocalPhotos([...localPhotos, ...validUrls]);
      } catch (e) { Alert.alert('Erreur', 'Upload photos échoué'); } 
      finally { setLoading(false); }
    }
  };

  const saveChanges = async () => {
    setLoading(true);
    try {
      const updatePayload = { offers: localOffres, coachingOffers: localCoaching, openingHours: localHours, coaches: localCoaches, freeTrials: localFreeTrials, logoUrl: localLogo, photos: localPhotos };
      if (gymData?.subscription?.plan === 'partner_plus' || localPartnerOffer.name) {
        if (!localPartnerOffer.targetOfferId) {
          Alert.alert('Action Requise', "Veuillez vérifier la configuration de votre offre Partner+ dans la section 'Offres'.");
          setLoading(false); return;
        }
        updatePayload.partnerOffer = localPartnerOffer;
      }
      await updateGymProfile(auth.currentUser.uid, updatePayload);
      Alert.alert('Succès', 'Profil mis à jour !');
      onClose();
    } catch (e) { Alert.alert('Erreur', e.message); }
    setLoading(false);
  };

  const updateHours = (day, field, value) => setLocalHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }));

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { height: '90%', padding: 0 }]}>
            <View style={{ padding: 24, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Gestion Profil</Text>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}><X size={20} color={theme.colors.text} /></TouchableOpacity>
              </View>
              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                <TouchableOpacity onPress={pickLogo} activeOpacity={0.8} style={styles.logoEditWrapper} disabled={loading}>
                  {loading ? <ActivityIndicator color={theme.colors.primary} /> : localLogo ? <Image source={{ uri: localLogo }} style={styles.logoPreview} /> : <View style={[styles.logoPreview, { backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' }]}><Dumbbell size={30} color={theme.colors.textLight} /></View>}
                  <View style={styles.cameraIconBadge}><Camera size={14} color={theme.colors.background} /></View>
                </TouchableOpacity>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 8 }}>Modifier la photo de profil</Text>
              </View>
              <View style={styles.tabBar}>
                {['offres', 'horaires', 'coachs', 'photos'].map((tab) => (
                  <TouchableOpacity key={tab} style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]} onPress={() => setActiveTab(tab)}>
                    <Text style={[styles.tabBtnText, activeTab === tab && styles.tabBtnTextActive]}>{tab.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 100 }}>
              {activeTab === 'offres' && (
                <View style={{ gap: 20 }}>
                  {(gymData?.subscription?.plan === 'partner_plus' || localPartnerOffer.name) && (
                    <PartnerOfferBuilder offer={localPartnerOffer} onChange={setLocalPartnerOffer} gymOffers={localOffres} gymCoaching={localCoaching} />
                  )}
                  <OffreBuilder offers={localOffres} onAdd={(o) => setLocalOffres([...localOffres, o])} onDelete={(id) => setLocalOffres(localOffres.filter((o) => o.id !== id))} />
                  <CoachingBuilder coachingOffers={localCoaching} onAdd={(c) => setLocalCoaching([...localCoaching, c])} onDelete={(id) => setLocalCoaching(localCoaching.filter((c) => c.id !== id))} />
                </View>
              )}
              {activeTab === 'horaires' && (
                <View style={{ gap: 20 }}>
                  <FreeTrialCounter count={localFreeTrials} onChange={setLocalFreeTrials} />
                  <Text style={styles.sectionHeader}>Horaires d'ouverture</Text>
                  <HoursBuilder hours={localHours} onUpdate={updateHours} />
                </View>
              )}
              {activeTab === 'coachs' && (
                <View><CoachBuilder coaches={localCoaches} onAdd={(c) => setLocalCoaches([...localCoaches, c])} onDelete={(id) => setLocalCoaches(localCoaches.filter((c) => c.id !== id))} /></View>
              )}
              {activeTab === 'photos' && (
                <View>
                  <TouchableOpacity style={styles.addMerchBtn} onPress={pickGymPhotos} disabled={loading}>
                    {loading ? <ActivityIndicator color={theme.colors.background} /> : <><Plus size={20} color={theme.colors.background} /><Text style={styles.addMerchText}>Ajouter des photos</Text></>}
                  </TouchableOpacity>
                  <View style={styles.photoGrid}>
                    {localPhotos.length === 0 ? (
                      <Text style={styles.emptyText}>Aucune photo du club ajoutée.</Text>
                    ) : (
                      localPhotos.map((uri, index) => (
                        <View key={index} style={styles.photoItem}>
                          <Image source={{ uri }} style={styles.photoImage} />
                          <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setLocalPhotos(localPhotos.filter((_, i) => i !== index))}><X size={14} color={theme.colors.text} /></TouchableOpacity>
                        </View>
                      ))
                    )}
                  </View>
                </View>
              )}
            </ScrollView>
            <View style={{ position: 'absolute', bottom: 24, left: 24, right: 24 }}>
              <TouchableOpacity style={styles.saveBtn} onPress={saveChanges} disabled={loading}>
                {loading ? <ActivityIndicator color={theme.colors.background} /> : <Text style={styles.saveBtnText}>Enregistrer les modifications</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const MerchModal = ({ visible, onClose, gymId, merch = [] }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');
  const [uploadingImages, setUploadingImages] = useState(false);

  const [newItem, setNewItem] = useState({ name: '', price: '', description: '', category: 'clothing', images: [], sizes: { S: 0, M: 0, L: 0, XL: 0, Unique: 0 } });

  const MERCH_CATEGORIES = [
    { id: 'clothing', label: 'Vêtements', icon: Shirt, color: theme.colors.purple },
    { id: 'equipment', label: 'Équipement', icon: Dumbbell, color: '#FF375F' },
    { id: 'nutrition', label: 'Nutrition', icon: Zap, color: theme.colors.info },
    { id: 'accessory', label: 'Accessoire', icon: Watch, color: theme.colors.warning },
    { id: 'other', label: 'Autre', icon: Package, color: theme.colors.primary },
  ];
  const FILTER_CATEGORIES = [{ id: 'all', label: 'Tout', icon: LayoutGrid, color: theme.colors.text }, ...MERCH_CATEGORIES];

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsMultipleSelection: true, quality: 0.8 });
    if (!result.canceled) {
      setUploadingImages(true);
      try {
        const promises = result.assets.map((a) => uploadImageToFirebase(a.uri, 'merch'));
        const urls = await Promise.all(promises);
        const validUrls = urls.filter((u) => u && u.startsWith('http'));
        setNewItem({ ...newItem, images: [...newItem.images, ...validUrls] });
      } catch (e) { Alert.alert('Erreur', 'Upload échoué'); } 
      finally { setUploadingImages(false); }
    }
  };

  const updateSizeStock = (size, value) => setNewItem((prev) => ({ ...prev, sizes: { ...prev.sizes, [size]: Math.max(0, value) } }));

  const saveItem = async () => {
    if (!newItem.name || !newItem.price) return Alert.alert('Erreur', 'Nom et prix requis');
    if (uploadingImages) return Alert.alert('Patience', "Images en cours d'envoi...");
    setLoading(true);
    try {
      const itemToSave = { ...newItem, id: Date.now().toString(), createdAt: new Date().toISOString() };
      await addMerchItem(gymId, itemToSave);
      setIsAdding(false);
      setNewItem({ name: '', price: '', description: '', category: 'clothing', images: [], sizes: { S: 0, M: 0, L: 0, XL: 0, Unique: 0 } });
    } catch (e) { Alert.alert('Erreur', e.message); }
    setLoading(false);
  };

  const deleteItem = async (item) => {
    await removeMerchItem(gymId, item);
  };

  const filteredMerch = merch.filter((item) => filterCategory === 'all' || item.category === filterCategory);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { height: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{isAdding ? 'Nouvel Article' : 'Boutique & Merch'}</Text>
              <TouchableOpacity onPress={() => (isAdding ? setIsAdding(false) : onClose())} style={styles.closeBtn}><X size={20} color={theme.colors.text} /></TouchableOpacity>
            </View>

            {!isAdding ? (
              <View style={{ flex: 1 }}>
                <View style={{ marginBottom: 15, height: 45 }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                    {FILTER_CATEGORIES.map((cat) => {
                      const Icon = cat.icon; const isActive = filterCategory === cat.id;
                      const activeBg = isActive ? `rgba(${hexToRgb(cat.color)}, 0.15)` : 'rgba(255,255,255,0.05)';
                      const borderColor = isActive ? cat.color : theme.colors.border;
                      const textColor = isActive ? cat.color : theme.colors.textDim;
                      return (
                        <TouchableOpacity key={cat.id} style={[styles.categoryChip, { backgroundColor: activeBg, borderColor: borderColor, borderWidth: 1 }]} onPress={() => setFilterCategory(cat.id)}>
                          <Icon size={16} color={textColor} />
                          <Text style={[styles.categoryChipText, { color: textColor, fontWeight: isActive ? '700' : '600' }]}>{cat.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  <TouchableOpacity style={styles.addMerchBtn} onPress={() => setIsAdding(true)}>
                    <Plus size={20} color={theme.colors.background} />
                    <Text style={styles.addMerchText}>Ajouter un article</Text>
                  </TouchableOpacity>
                  {filteredMerch.length === 0 ? (
                    <View style={styles.emptyContainer}><ShoppingBag size={48} color={theme.colors.border} /><Text style={styles.emptyText}>Aucun article dans cette catégorie</Text></View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      {filteredMerch.map((item) => (
                        <View key={item.id} style={styles.merchListItem}>
                          {item.images && item.images.length > 0 && item.images[0] && item.images[0].startsWith('http') ? (
                            <Image source={{ uri: item.images[0] }} style={styles.merchListImg} />
                          ) : (
                            <View style={[styles.merchListImg, { backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' }]}><ShoppingBag size={20} color={theme.colors.textDim} /></View>
                          )}
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={styles.merchListName}>{item.name}</Text>
                            <Text style={styles.merchListPrice}>{item.price}€</Text>
                            <Text style={{ color: theme.colors.textLight, fontSize: 10, marginTop: 4 }}>{Object.entries(item.sizes || {}).filter(([, q]) => q > 0).map(([s, q]) => `${s}:${q}`).join('  ')}</Text>
                          </View>
                          <TouchableOpacity onPress={() => deleteItem(item)} style={styles.deleteBadgeList}><Trash2 size={16} color={theme.colors.danger} /></TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </ScrollView>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.inputLabel}>Photos</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageUploadScroll}>
                  <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImages} disabled={uploadingImages}>
                    {uploadingImages ? <ActivityIndicator color={theme.colors.primary} /> : <Plus size={24} color={theme.colors.primary} />}
                  </TouchableOpacity>
                  {newItem.images.map((img, idx) => (
                    <View key={idx} style={styles.uploadedImgWrapper}>
                      <Image source={{ uri: img }} style={styles.uploadedImg} />
                      <TouchableOpacity style={styles.removeImgBtn} onPress={() => setNewItem({ ...newItem, images: newItem.images.filter((_, i) => i !== idx) })}><X size={12} color={theme.colors.text} /></TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
                <Text style={styles.inputLabel}>Catégorie</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                  {MERCH_CATEGORIES.map((cat) => {
                    const Icon = cat.icon; const isActive = newItem.category === cat.id;
                    const activeBg = isActive ? `rgba(${hexToRgb(cat.color)}, 0.15)` : 'rgba(255,255,255,0.05)';
                    const borderColor = isActive ? cat.color : theme.colors.border;
                    const textColor = isActive ? cat.color : theme.colors.textDim;
                    return (
                      <TouchableOpacity key={cat.id} style={[styles.categoryChip, { backgroundColor: activeBg, borderColor: borderColor, borderWidth: 1 }]} onPress={() => setNewItem({ ...newItem, category: cat.id })}>
                        <Icon size={16} color={textColor} />
                        <Text style={[styles.categoryChipText, { color: textColor, fontWeight: isActive ? '700' : '600' }]}>{cat.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <Text style={styles.inputLabel}>Informations</Text>
                <TextInput style={styles.merchInput} placeholder="Nom de l'article" placeholderTextColor="#666" value={newItem.name} onChangeText={(t) => setNewItem({ ...newItem, name: t })} />
                <TextInput style={styles.merchInput} placeholder="Prix (€)" placeholderTextColor="#666" keyboardType="numeric" value={newItem.price} onChangeText={(t) => setNewItem({ ...newItem, price: t })} />
                <TextInput style={[styles.merchInput, { height: 80 }]} placeholder="Description" placeholderTextColor="#666" multiline value={newItem.description} onChangeText={(t) => setNewItem({ ...newItem, description: t })} />
                <Text style={styles.inputLabel}>Stocks</Text>
                {newItem.category === 'clothing' ? (
                  <View style={styles.sizeGridContainer}>
                    {['S', 'M', 'L', 'XL'].map((size) => (
                      <View key={size} style={styles.sizeStockItem}>
                        <Text style={styles.sizeLabel}>{size}</Text>
                        <View style={styles.stockControl}>
                          <TouchableOpacity onPress={() => updateSizeStock(size, newItem.sizes[size] - 1)} style={styles.stockBtn}><Minus size={14} color={theme.colors.text} /></TouchableOpacity>
                          <Text style={styles.stockValue}>{newItem.sizes[size]}</Text>
                          <TouchableOpacity onPress={() => updateSizeStock(size, newItem.sizes[size] + 1)} style={[styles.stockBtn, styles.stockBtnPlus]}><Plus size={14} color={theme.colors.background} /></TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.simpleStockContainer}>
                    <Text style={styles.sizeLabel}>Quantité disponible</Text>
                    <View style={styles.stockControlLarge}>
                      <TouchableOpacity onPress={() => updateSizeStock('Unique', newItem.sizes['Unique'] - 1)} style={styles.stockBtnLarge}><Minus size={20} color={theme.colors.text} /></TouchableOpacity>
                      <Text style={styles.stockValueLarge}>{newItem.sizes['Unique']}</Text>
                      <TouchableOpacity onPress={() => updateSizeStock('Unique', newItem.sizes['Unique'] + 1)} style={[styles.stockBtnLarge, styles.stockBtnPlus]}><Plus size={20} color={theme.colors.background} /></TouchableOpacity>
                    </View>
                  </View>
                )}
                <TouchableOpacity style={styles.saveBtn} onPress={saveItem} disabled={loading}>
                  {loading ? <ActivityIndicator color={theme.colors.background} /> : <Text style={styles.saveBtnText}>Publier l'article</Text>}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const DocumentsModal = ({ visible, onClose, gymId, currentDocs = [] }) => {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
      if (!result.canceled) {
        setUploading(true);
        const file = result.assets[0];
        const downloadUrl = await uploadImageToFirebase(file.uri, 'registration_documents');
        if (!downloadUrl || !downloadUrl.startsWith('http')) throw new Error('Upload invalide');
        const newDoc = { id: Date.now().toString(), name: file.name, size: (file.size / 1024 / 1024).toFixed(2) + ' MB', date: new Date().toLocaleDateString('fr-FR'), url: downloadUrl, type: file.mimeType };
        await addRegistrationDocument(gymId, newDoc);
      }
    } catch (error) { Alert.alert('Erreur', 'Import impossible. Vérifiez votre connexion.'); } 
    finally { setUploading(false); }
  };

  const deleteDocument = async (docItem) => {
    await removeRegistrationDocument(gymId, docItem);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Documents d'inscription</Text>
              <Text style={styles.modalSubtitle}>{currentDocs.length} fichier(s)</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}><Ionicons name="close" size={20} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 15, paddingHorizontal: 24, marginBottom: 20 }}>
            <TouchableOpacity style={styles.addPreviewCard} onPress={handleUpload} disabled={uploading}>
              {uploading ? <ActivityIndicator color={theme.colors.primary} /> : <Upload size={24} color={theme.colors.primary} />}
            </TouchableOpacity>
            {currentDocs.map((item) => {
              const isPdf = item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf');
              return (
                <View key={item.id} style={styles.previewCard}>
                  <TouchableOpacity style={styles.deleteBadge} onPress={() => deleteDocument(item)}><Ionicons name="trash" size={12} color={theme.colors.text} /></TouchableOpacity>
                  <TouchableOpacity style={styles.previewMedia} onPress={() => Linking.openURL(item.url)}>
                    {isPdf ? <View style={styles.pdfIconContainer}><FileText size={32} color={theme.colors.text} /><View style={styles.pdfBadgeLabel}><Text style={styles.pdfBadgeText}>PDF</Text></View></View> : <Image source={{ uri: item.url }} style={styles.previewImage} resizeMode="cover" />}
                    <View style={styles.eyeOverlay}><Eye size={16} color={theme.colors.text} /></View>
                  </TouchableOpacity>
                  <Text style={styles.previewName} numberOfLines={1}>{item.name}</Text>
                </View>
              );
            })}
          </ScrollView>
          <TouchableOpacity style={styles.doneBtn} onPress={onClose}><Text style={styles.doneBtnText}>Terminer</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// ==================================================================================
// 5. ECRAN PRINCIPAL DES SETTINGS
// ==================================================================================

export default function GymSettingsScreen() {
  const router = useRouter();
  const [gymData, setGymData] = useState(null);
  const [loading, setLoading] = useState(true);

  // MODALES
  const [docModalVisible, setDocModalVisible] = useState(false);
  const [merchModalVisible, setMerchModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [notifModalVisible, setNotifModalVisible] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'gyms', auth.currentUser?.uid), (docSnap) => {
      setGymData(docSnap.data());
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    try { await signOut(auth); } catch (e) { Alert.alert('Erreur', e.message); }
  };
  const handleDeleteAccount = () => { /* À implémenter plus tard */ };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Réglages</Text>
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {!loading && (
            <TouchableOpacity activeOpacity={0.9} onPress={() => setInfoModalVisible(true)}>
              <View style={styles.gymCardContainer}>
                <View style={styles.gymLogoPlaceholder}>
                  {gymData?.logoUrl ? <Image source={{ uri: gymData.logoUrl }} style={{ width: '100%', height: '100%', borderRadius: 12 }} /> : <Dumbbell size={28} color={theme.colors.textLight} />}
                </View>
                <View style={styles.cardCenterContent}>
                  <View style={styles.badgesRow}>
                    <View style={styles.ratingBadge}><Star size={10} color={theme.colors.background} fill={theme.colors.background} /><Text style={styles.ratingText}>{gymData?.rating || '5.0'}</Text></View>
                    <View style={styles.statusBadge}><Text style={styles.statusBadgeText}>ESPACE PRO</Text></View>
                  </View>
                  <Text style={styles.gymName} numberOfLines={1}>{gymData?.gymName}</Text>
                  <View style={styles.addressRow}><MapPin size={12} color={theme.colors.primary} /><Text style={styles.addressText} numberOfLines={1}>{gymData?.address}</Text></View>
                </View>
              </View>
            </TouchableOpacity>
          )}

          <Text style={styles.sectionTitleLabel}>ADMINISTRATION</Text>
          <View style={styles.sectionBlock}>
            <SettingItem icon={SettingsIcon} label="Informations" subLabel="Modifier formules, horaires, coachs" onPress={() => setInfoModalVisible(true)} />
            <SettingItem icon={CreditCard} label="Abonnement & Facturation" subLabel="Gérer votre offre Partner" onPress={() => setSubModalVisible(true)} />
            <SettingItem icon={FileText} label="Documents d'inscription" subLabel="Configuration des fiches PDF" onPress={() => setDocModalVisible(true)} />
          </View>

          <Text style={styles.sectionTitleLabel}>COMMERCE</Text>
          <View style={styles.sectionBlock}>
            <SettingItem icon={ShoppingBag} label="Merch & Équipements" subLabel="Gérer votre boutique en ligne" onPress={() => setMerchModalVisible(true)} />
          </View>

          <Text style={styles.sectionTitleLabel}>PRÉFÉRENCES</Text>
          <View style={styles.sectionBlock}>
            <SettingItem icon={Bell} label="Notifications" subLabel="Alertes membres, messages, présences" onPress={() => setNotifModalVisible(true)} />
          </View>

          <Text style={styles.sectionTitleLabel}>SUPPORT & LÉGAL</Text>
          <View style={styles.sectionBlock}>
            <SettingItem icon={Shield} label="Conditions Générales (CGU)" subLabel="Règles d'utilisation et mentions légales" onPress={() => router.push('/legal/cgu')} />
            <SettingItem icon={CircleHelp} label="Centre d'aide" subLabel="Support et FAQ" onPress={() => {}} />
          </View>

          <Text style={styles.sectionTitleLabel}>COMPTE</Text>
          <View style={[styles.sectionBlock]}>
            <SettingItem icon={LogOut} label="Se déconnecter" onPress={handleLogout} />
            <SettingItem icon={Trash2} label="Supprimer le compte" isDestructive onPress={handleDeleteAccount} />
          </View>
        </ScrollView>
      </SafeAreaView>

      <MerchModal visible={merchModalVisible} onClose={() => setMerchModalVisible(false)} gymId={auth.currentUser?.uid} merch={gymData?.merch || []} />
      <InfoGymModal visible={infoModalVisible} onClose={() => setInfoModalVisible(false)} gymData={gymData} />
      <DocumentsModal visible={docModalVisible} onClose={() => setDocModalVisible(false)} gymId={auth.currentUser?.uid} currentDocs={gymData?.registrationDocuments || []} />
      <SubscriptionModal visible={subModalVisible} onClose={() => setSubModalVisible(false)} currentPlan={gymData?.subscription?.plan} currentPartnerOffer={gymData?.partnerOffer} gymOffers={gymData?.offers || []} gymCoaching={gymData?.coachingOffers || []} />
      <NotificationsModal visible={notifModalVisible} onClose={() => setNotifModalVisible(false)} currentSettings={gymData?.notificationSettings} />
    </View>
  );
}

const SettingItem = ({ icon: Icon, label, subLabel, isDestructive = false, onPress }) => (
  <TouchableOpacity style={styles.itemContainer} activeOpacity={0.7} onPress={onPress}>
    <View style={[styles.iconBox, { backgroundColor: isDestructive ? theme.colors.dangerTransparent : theme.colors.border }]}>
      <Icon size={20} color={isDestructive ? theme.colors.danger : theme.colors.text} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[styles.itemLabel, isDestructive && styles.destructiveLabel]}>{label}</Text>
      {subLabel && <Text style={styles.itemSubLabel}>{subLabel}</Text>}
    </View>
    <ChevronRight size={18} color={theme.colors.textLight} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  headerTitle: { fontSize: 32, fontWeight: '800', color: theme.colors.text },
  scrollContent: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 100 },
  sectionHeader: { color: theme.colors.textLight, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginBottom: 12 },
  sectionBlock: { backgroundColor: theme.colors.card, borderRadius: 20, overflow: 'hidden', marginBottom: 24, borderWidth: 1, borderColor: theme.colors.border },
  itemContainer: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  iconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  itemLabel: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  itemSubLabel: { color: theme.colors.textDim, fontSize: 12, marginTop: 2 },
  destructiveLabel: { color: theme.colors.danger },
  sectionTitleLabel: { marginLeft: 10, marginBottom: 8, color: theme.colors.textLight, fontSize: 12, fontWeight: '700', letterSpacing: 1 },

  gymCardContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, borderRadius: 20, padding: 16, marginBottom: 30, borderWidth: 1, borderColor: theme.colors.border, minHeight: 110 },
  gymLogoPlaceholder: { width: 70, height: 70, borderRadius: 12, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  cardCenterContent: { flex: 1, gap: 4, justifyContent: 'center' },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.text, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, gap: 4 },
  ratingText: { fontSize: 10, fontWeight: '800', color: theme.colors.background },
  statusBadge: { backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusBadgeText: { fontSize: 9, fontWeight: '900', color: theme.colors.text },
  gymName: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressText: { color: theme.colors.textDim, fontSize: 12 },

  modalOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 25 },
  modalTitle: { color: theme.colors.text, fontSize: 22, fontWeight: '800' },
  modalSubtitle: { color: theme.colors.textLight, fontSize: 13, marginTop: 4 },
  closeBtn: { padding: 8, backgroundColor: theme.colors.border, borderRadius: 12 },

  logoEditWrapper: { position: 'relative', width: 90, height: 90 },
  logoPreview: { width: 90, height: 90, borderRadius: 45, borderWidth: 2, borderColor: theme.colors.primary },
  cameraIconBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: theme.colors.primary, width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.card },
  tabBar: { flexDirection: 'row', backgroundColor: theme.colors.border, borderRadius: 14, padding: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabBtnActive: { backgroundColor: theme.colors.primary },
  tabBtnText: { color: theme.colors.textLight, fontSize: 11, fontWeight: '800' },
  tabBtnTextActive: { color: theme.colors.background },

  cardSection: { backgroundColor: theme.colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.colors.border, marginBottom: 20 },
  miniLabel: { color: theme.colors.textLight, fontSize: 10, fontWeight: '800', marginBottom: 10, letterSpacing: 1 },
  miniInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 12, height: 48, borderWidth: 1, borderColor: theme.colors.border, marginBottom: 10 },
  miniInputText: { flex: 1, marginLeft: 10, color: theme.colors.text, fontSize: 14 },
  rowInputs: { flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'center' },
  fullWidthAddBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.primary, borderRadius: 14, paddingVertical: 14, marginTop: 5 },
  addBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 14 },
  listContainer: { marginTop: 15, gap: 10 },
  offerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, padding: 15, borderRadius: 18, marginBottom: 10, borderWidth: 1, borderColor: theme.colors.border },
  offerIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  listTitle: { color: theme.colors.text, fontWeight: '700', fontSize: 15 },
  listSub: { color: theme.colors.textLight, fontSize: 12, marginTop: 2 },
  deleteCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: theme.colors.dangerTransparent, justifyContent: 'center', alignItems: 'center' },
  actionPillBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.border, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border },
  actionPillText: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.primary, position: 'absolute', top: 8, right: 12 },

  hourRowItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  dayToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: theme.colors.textLight, justifyContent: 'center', alignItems: 'center' },
  checkboxActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  dayLabelText: { color: theme.colors.textDim, fontSize: 14 },
  hourInputsRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniTimeBtn: { padding: 6, backgroundColor: theme.colors.border, borderRadius: 5 },
  miniTimeText: { color: theme.colors.primary, fontSize: 12 },
  closedText: { color: theme.colors.danger, fontSize: 12 },

  inputStack: { gap: 0, flex: 1, justifyContent: 'center' },
  coachCard: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: theme.colors.border, borderRadius: 12, marginBottom: 5 },
  coachAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  coachAvatarImg: { width: '100%', height: '100%' },
  avatarText: { color: theme.colors.background, fontWeight: '800' },
  coachInfo: { flex: 1, marginLeft: 12 },
  coachFormRow: { flexDirection: 'row', gap: 15, marginBottom: 15 },
  coachPhotoPicker: { width: 96, height: 96, borderRadius: 16, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  coachPhotoPreview: { width: '100%', height: '100%', borderRadius: 16 },
  addPhotoBadge: { position: 'absolute', bottom: -5, right: -5, backgroundColor: theme.colors.text, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  counterContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: theme.colors.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: theme.colors.border, marginBottom: 20 },
  counterInfo: { flex: 1 },
  counterLabel: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  counterSub: { color: theme.colors.textLight, fontSize: 11, marginTop: 2 },
  counterControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  counterBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  counterBtnActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  counterValueWrapper: { minWidth: 24, alignItems: 'center' },
  counterValue: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },

  premiumModal: { shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 10 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 25, paddingHorizontal: 5 },
  fixedHeaderIcon: { position: 'absolute', left: 0, width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center', zIndex: 1 },
  modalTitleCentered: { flex: 1, color: theme.colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  modalIconCircle: { width: 50, height: 50, borderRadius: 25, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center' },
  daysScroll: { paddingBottom: 20, gap: 10 },
  dayChipModal: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: theme.colors.border },
  dayChipActiveModal: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  dayTextModal: { color: theme.colors.textDim, fontSize: 13, fontWeight: '700' },
  dayTextActiveModal: { color: theme.colors.background },
  planningFormCard: { backgroundColor: theme.colors.border, padding: 15, borderRadius: 20, marginBottom: 20, borderWidth: 1, borderColor: theme.colors.border },
  timePickerBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.card, padding: 12, borderRadius: 12 },
  timePickerText: { color: theme.colors.text, fontSize: 13, fontWeight: '600' },
  activityInputModal: { backgroundColor: theme.colors.card, borderRadius: 12, padding: 12, color: theme.colors.text, marginTop: 10, fontSize: 14 },
  addSessionBtnModal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.primary, paddingVertical: 12, borderRadius: 12, marginTop: 15 },
  addSessionTextModal: { color: theme.colors.background, fontWeight: '800', fontSize: 13 },
  listHeaderLabel: { color: theme.colors.textLight, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  sessionsListModal: { flex: 1, marginBottom: 20 },
  sessionItemModal: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, padding: 12, borderRadius: 14, marginBottom: 8 },
  sessionTimeBadge: { backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  sessionTimeText: { color: theme.colors.primary, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  sessionActivityText: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  sessionHoursText: { color: theme.colors.textLight, fontSize: 12 },
  pricingInputsBox: { gap: 15, marginBottom: 25 },
  priceInputGroup: { gap: 8 },
  priceInputLabel: { color: theme.colors.textLight, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  priceInputWrapperModal: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 15, height: 52, borderWidth: 1, borderColor: theme.colors.border },
  priceInputModal: { flex: 1, color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  currencyModal: { color: theme.colors.primary, fontWeight: '800', fontSize: 18 },
  pickerModalContent: { backgroundColor: theme.colors.card, width: width * 0.85, borderRadius: 24, overflow: 'hidden', paddingBottom: 10 },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  pickerTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  pickerItem: { paddingVertical: 15, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  pickerItemText: { color: theme.colors.text, fontSize: 18, fontWeight: '600' },
  saveBtn: { backgroundColor: theme.colors.text, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: theme.colors.background, fontWeight: '900', fontSize: 16 },
  saveModalBtn: { backgroundColor: theme.colors.text, paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  saveModalText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },
  addMerchBtn: { backgroundColor: theme.colors.primary, flexDirection: 'row', height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10, marginBottom: 15 },
  addMerchText: { color: theme.colors.background, fontWeight: '800', fontSize: 14 },
  merchListItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, padding: 12, borderRadius: 18, marginBottom: 12, borderWidth: 1, borderColor: theme.colors.border },
  merchListImg: { width: 50, height: 50, borderRadius: 10 },
  merchListName: { color: theme.colors.text, fontWeight: '700', fontSize: 15 },
  merchListPrice: { color: theme.colors.primary, fontWeight: '600', fontSize: 13, marginTop: 2 },
  imageUploadScroll: { flexDirection: 'row', marginBottom: 20 },
  imagePickerBtn: { width: 80, height: 80, borderRadius: 16, borderStyle: 'dashed', borderWidth: 2, borderColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  uploadedImgWrapper: { marginLeft: 10, position: 'relative' },
  uploadedImg: { width: 80, height: 80, borderRadius: 16 },
  removeImgBtn: { position: 'absolute', top: -5, right: -5, backgroundColor: theme.colors.danger, borderRadius: 10, padding: 2 },
  merchInput: { backgroundColor: theme.colors.border, borderRadius: 16, padding: 16, color: theme.colors.text, fontSize: 15, marginBottom: 12 },
  inputLabel: { color: theme.colors.textLight, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 10 },
  categoryScroll: { gap: 10, paddingRight: 20 },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: theme.colors.border },
  categoryChipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  categoryChipText: { color: theme.colors.textDim, fontSize: 13, fontWeight: '600' },
  categoryChipTextActive: { color: theme.colors.background, fontWeight: '700' },
  sizeGridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10, marginBottom: 20 },
  sizeStockItem: { width: '47%', backgroundColor: theme.colors.border, borderRadius: 16, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  sizeLabel: { color: theme.colors.textDim, fontWeight: '700', fontSize: 12, marginBottom: 10, textTransform: 'uppercase' },
  stockControl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  stockBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.colors.card, justifyContent: 'center', alignItems: 'center' },
  stockBtnPlus: { backgroundColor: theme.colors.primary },
  stockValue: { color: theme.colors.text, fontWeight: '800', fontSize: 18 },
  simpleStockContainer: { backgroundColor: theme.colors.border, borderRadius: 16, padding: 20, marginTop: 10, marginBottom: 20, borderWidth: 1, borderColor: theme.colors.border, alignItems: 'center' },
  stockControlLarge: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  stockBtnLarge: { width: 50, height: 50, borderRadius: 25, backgroundColor: theme.colors.card, justifyContent: 'center', alignItems: 'center' },
  stockValueLarge: { color: theme.colors.text, fontWeight: '800', fontSize: 32 },

  // STYLES CARTE DOCUMENT
  previewCard: { width: 90, height: 120, backgroundColor: theme.colors.border, borderRadius: 16, padding: 6, alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  previewMedia: { width: '100%', height: 75, borderRadius: 10, overflow: 'hidden', backgroundColor: theme.colors.card, marginBottom: 6, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  pdfIconContainer: { width: '100%', height: '100%', backgroundColor: '#333', alignItems: 'center', justifyContent: 'center' },
  pdfBadgeLabel: { position: 'absolute', bottom: 6, backgroundColor: theme.colors.danger, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4 },
  pdfBadgeText: { color: theme.colors.text, fontSize: 7, fontWeight: '900' },
  previewImage: { width: '100%', height: '100%', backgroundColor: theme.colors.background },
  eyeOverlay: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', padding: 4, borderRadius: 10 },
  previewName: { color: theme.colors.text, fontSize: 9, marginTop: 0, textAlign: 'center' },
  addPreviewCard: { width: 90, height: 120, backgroundColor: theme.colors.primaryTransparent, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderWidth: 2, borderColor: theme.colors.primaryTransparent },
  deleteBadge: { position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.danger, borderRadius: 12, padding: 4, zIndex: 10 },
  deleteBadgeList: { padding: 8, backgroundColor: theme.colors.dangerTransparent, borderRadius: 8 },
  doneBtn: { backgroundColor: theme.colors.text, padding: 18, borderRadius: 18, alignItems: 'center' },
  doneBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },
  emptyContainer: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { color: theme.colors.textLight, fontSize: 13, textAlign: 'center', marginTop: 10 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  photoItem: { width: (width - 60) / 3, height: (width - 60) / 3, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  photoImage: { width: '100%', height: '100%' },
  removePhotoBtn: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', padding: 4, borderRadius: 10 },

  b2bCard: { backgroundColor: theme.colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.colors.border, marginBottom: 15 },
  b2bCardActive: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryTransparent },
  b2bBadge: { position: 'absolute', top: -10, right: 20, backgroundColor: theme.colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  b2bBadgeText: { color: theme.colors.background, fontSize: 10, fontWeight: '800' },
  b2bHeader: { marginBottom: 15, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  b2bHeaderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  b2bTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  b2bPrice: { color: theme.colors.primary, fontSize: 22, fontWeight: '700', marginVertical: 4 },
  b2bSubtitle: { color: theme.colors.textDim, fontSize: 13 },
  b2bFeatures: { gap: 8 },
  radioCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.textLight, justifyContent: 'center', alignItems: 'center' },
  radioActive: { borderColor: theme.colors.primary },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.primary },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { fontSize: 13, flex: 1 },

  // STYLES NOTIFICATIONS & PARTNER CONFIG
  notificationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.border, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border },
  notificationIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  notificationLabel: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  notificationSub: { color: theme.colors.textDim, fontSize: 12, marginTop: 2 },
  partnerConfigContainer: { backgroundColor: 'rgba(255, 214, 10, 0.05)', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.colors.yellow, marginBottom: 20 },
  partnerConfigHeader: { marginBottom: 20 },
  partnerConfigTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '800', marginTop: 10, marginBottom: 5 },
  partnerConfigSub: { color: theme.colors.textDim, fontSize: 13, lineHeight: 18 },
  partnerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.yellow, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, gap: 6 },
  partnerBadgeText: { color: theme.colors.background, fontSize: 10, fontWeight: '800' },
  b2bCardPartner: { borderColor: theme.colors.yellow, backgroundColor: 'rgba(255, 214, 10, 0.02)' },
  offerSelectChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: theme.colors.border },
  offerSelectChipActive: { backgroundColor: theme.colors.yellow, borderColor: theme.colors.yellow },
  offerSelectChipText: { color: theme.colors.textDim, fontSize: 13, fontWeight: '600' },
  offerSelectChipTextActive: { color: theme.colors.background, fontWeight: '800' },
  emptyContainerSmall: { alignItems: 'center', padding: 20, backgroundColor: theme.colors.dangerTransparent, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 69, 58, 0.2)' },
  emptyTextModal: { color: 'rgba(255,255,255,0.8)', fontSize: 13, textAlign: 'center', fontWeight: '500' },
});