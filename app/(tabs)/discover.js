/* ========================= app/(tabs)/discover.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Search, MapPin, Filter, Star, ChevronDown, ChevronUp, Clock, Users, Ticket, 
  AlignLeft, CalendarDays, UserPlus, MessageSquare, Dumbbell, X, Swords, Trophy, 
  Wind, Waves, Music, Mountain, Check, Image as ImageIcon, UserCheck, Map as MapIcon, 
  List as ListIcon, Crown, Gift, Zap
} from 'lucide-react-native';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StatusBar, StyleSheet, Text, TouchableOpacity, View, TextInput, ScrollView, 
  FlatList, ActivityIndicator, LayoutAnimation, Platform, UIManager, Alert, Modal, 
  Image, Dimensions, Switch, PanResponder
} from 'react-native';
import { auth, db } from '../../src/config/firebase';
import { collection, getDocs, query, orderBy, doc, onSnapshot, getDoc } from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';

import GymMap from '../../src/components/GymMap';
import { theme } from '../../src/theme/theme';
import { joinGymRequest, logGymInteraction } from '../../src/services/discoverService';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

// --- DATA CONSTANTS ---
const SPORTS_DATA = [
  { id: 'combat', label: 'Combat', icon: Swords, color: theme.colors.danger, subSports: ['MMA', 'Boxe Anglaise', 'Muay Thai', 'Kickboxing', 'Jiu-Jitsu Brésilien', 'Judo', 'Karaté', 'Lutte', 'Grappling', 'Krav Maga'] },
  { id: 'fitness', label: 'Fitness', icon: Dumbbell, color: theme.colors.primary, subSports: ['Musculation', 'CrossFit', 'Bodybuilding', 'Fitness', 'Haltérophilie', 'Powerlifting', 'Street Workout', 'HIIT', 'Circuit Training'] },
  { id: 'raquette', label: 'Raquette', icon: Trophy, color: theme.colors.yellow, subSports: ['Tennis', 'Padel', 'Badminton', 'Squash', 'Tennis de Table'] },
  { id: 'collectif', label: 'Sports Co', icon: Users, color: theme.colors.info, subSports: ['Football', 'Futsal', 'Basketball', 'Rugby', 'Handball', 'Volleyball'] },
  { id: 'zen', label: 'Bien-être', icon: Wind, color: theme.colors.purple, subSports: ['Yoga', 'Pilates', 'Stretching', 'Méditation'] },
  { id: 'aquatique', label: 'Aquatique', icon: Waves, color: '#007AFF', subSports: ['Natation', 'Aquagym', 'Aquabike'] },
  { id: 'danse', label: 'Danse', icon: Music, color: '#FF2D55', subSports: ['Danse Classique', 'Hip-Hop', 'Salsa', 'Zumba', 'Pole Dance'] },
  { id: 'outdoor', label: 'Outdoor', icon: Mountain, color: '#FF9500', subSports: ['Escalade', 'Athlétisme', 'Triathlon', 'Cyclisme', 'Running'] },
];

const AMENITIES_LIST = ['Douches', 'Vestiaires', 'Parking', 'Climatisation', 'Wifi', 'Sauna/Hammam', 'Espace Détente', 'Ring/Cage'];
const DISTANCE_OPTIONS = [5, 10, 20, 50, 100];
const WORKOUT_DENSITY_OPTIONS = [
  { id: 'relax', label: 'Relax (1-5/sem)', min: 1, max: 5 },
  { id: 'actif', label: 'Actif (5-15/sem)', min: 5, max: 15 },
  { id: 'intensif', label: 'Intensif (15+/sem)', min: 15, max: 999 },
];
const PRICE_LIMITS = {
  session: { max: 50, step: 5, label: 'À la séance' },
  month: { max: 150, step: 10, label: 'Mensuel' },
  year: { max: 1000, step: 50, label: 'Annuel' },
};

// --- COMPOSANT SLIDER MAISON ---
const CustomSlider = ({ value, max, onValueChange }) => {
  const [sliderWidth, setSliderWidth] = useState(0);
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => handleTouch(evt),
      onPanResponderMove: (evt) => handleTouch(evt),
    })
  ).current;

  const handleTouch = (evt) => {
    if (sliderWidth === 0) return;
    const locationX = evt.nativeEvent.locationX;
    const percentage = Math.min(Math.max(locationX / sliderWidth, 0), 1);
    const newValue = Math.round(percentage * max);
    onValueChange(newValue);
  };

  const percentage = Math.min(Math.max(value / max, 0), 1) * 100;

  return (
    <View style={styles.sliderContainer} onLayout={(e) => setSliderWidth(e.nativeEvent.layout.width)} {...panResponder.panHandlers}>
      <View style={styles.sliderTrack} />
      <View style={[styles.sliderFill, { width: `${percentage}%` }]} />
      <View style={[styles.sliderThumb, { left: `${percentage}%`, marginLeft: -12 }]} />
    </View>
  );
};

// --- SOUS-COMPOSANTS ---

const OfferDisplayCard = ({ offer }) => (
  <View style={styles.offerCard}>
    <View style={styles.offerHeader}>
      <Ticket size={16} color={theme.colors.primary} style={{ marginRight: 8 }} />
      <Text style={styles.offerTitle} numberOfLines={1}>{offer.name}</Text>
    </View>
    <View style={styles.offerPrices}>
      {offer.prices?.session && <Text style={styles.offerPriceItem}>{offer.prices.session}€ <Text style={styles.offerUnit}>/séance</Text></Text>}
      {offer.prices?.month && <Text style={styles.offerPriceItem}>{offer.prices.month}€ <Text style={styles.offerUnit}>/mois</Text></Text>}
      {offer.prices?.year && <Text style={styles.offerPriceItem}>{offer.prices.year}€ <Text style={styles.offerUnit}>/an</Text></Text>}
    </View>
    {offer.planning?.length > 0 && <Text style={styles.offerDetail}>{offer.planning.length} cours inclus/sem</Text>}
  </View>
);

const PartnerOfferCard = ({ offer }) => (
  <View style={styles.partnerOfferWrapper}>
    <LinearGradient colors={[`${theme.colors.yellow}1A`, `${theme.colors.yellow}05`]} style={styles.partnerOfferCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <View style={styles.partnerHeaderRow}>
        <View style={styles.partnerIconBox}><Gift size={16} color={theme.colors.yellow} /></View>
        <View style={styles.partnerBadge}>
          <Crown size={10} color={theme.colors.background} fill={theme.colors.background} />
          <Text style={styles.partnerBadgeText}>AVANTAGE PARTNER+</Text>
        </View>
      </View>
      <Text style={styles.partnerMainTitle}>{offer.name}</Text>
      <Text style={styles.partnerDesc}>{offer.description}</Text>
      <View style={styles.partnerFooterLine} />
    </LinearGradient>
  </View>
);

const PlanningRow = ({ day, time, activity }) => (
  <View style={styles.planningRow}>
    <View style={styles.planningTimeBadge}>
      <Text style={styles.planningTimeText}>{day.slice(0, 3).toUpperCase()}</Text>
    </View>
    <View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={styles.planningActivity}>{activity}</Text>
      <Text style={styles.planningHours}>{time}</Text>
    </View>
  </View>
);

const CoachDisplayItem = ({ coach }) => (
  <View style={styles.coachCardHorizontal}>
    <View style={styles.coachAvatarLarge}>
      {coach.image ? <Image source={{ uri: coach.image }} style={styles.coachAvatarImg} /> : <Text style={styles.coachInitialsLarge}>{coach.name ? coach.name[0].toUpperCase() : '?'}</Text>}
    </View>
    <Text style={styles.coachNameLarge} numberOfLines={1}>{coach.name}</Text>
    <Text style={styles.coachSpecialtyLarge} numberOfLines={1}>{coach.specialty}</Text>
  </View>
);

const ReviewCard = ({ userName, rating, comment, formattedDate, userPhoto }) => (
  <View style={styles.reviewCard}>
    <View style={styles.reviewHeader}>
      <View style={styles.reviewUser}>
        <View style={styles.reviewAvatar}>
          {userPhoto ? <Image source={{ uri: userPhoto }} style={{ width: '100%', height: '100%', borderRadius: 15 }} /> : <Text style={styles.reviewAvatarText}>{userName ? userName[0].toUpperCase() : 'A'}</Text>}
        </View>
        <View>
          <Text style={styles.reviewName}>{userName || 'Anonyme'}</Text>
          <Text style={styles.reviewDate}>{formattedDate}</Text>
        </View>
      </View>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={12} color={star <= rating ? theme.colors.yellow : theme.colors.border} fill={star <= rating ? theme.colors.yellow : 'transparent'} />)}
      </View>
    </View>
    {comment ? <Text style={styles.reviewComment}>{comment}</Text> : null}
  </View>
);

const PhotosTab = ({ photos = [] }) => {
  if (!photos || photos.length === 0) return <Text style={styles.emptyText}>Aucune photo disponible.</Text>;
  return (
    <View style={styles.tabContainer}>
      <View style={styles.photoGrid}>
        {photos.map((uri, index) => <Image key={index} source={{ uri }} style={styles.gridPhoto} />)}
      </View>
    </View>
  );
};

const OfferSelectionModal = ({ visible, onClose, offers, onSelect }) => (
  <Modal visible={visible} animationType="slide" transparent>
    <View style={styles.modalOverlayCenter}>
      <View style={styles.modalContentSmall}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Choisissez votre formule</Text>
          <TouchableOpacity onPress={onClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
          {offers.map((offer, idx) => {
            const isPartnerOffer = offer.type === 'partner_offer';
            return (
              <TouchableOpacity key={idx} style={[styles.offerSelectCard, isPartnerOffer && styles.offerSelectCardPartner]} onPress={() => onSelect(offer)}>
                {isPartnerOffer && <View style={styles.modalPartnerBadge}><Text style={styles.modalPartnerBadgeText}>OFFRE PARTNER+</Text></View>}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.offerSelectTitle, isPartnerOffer && { color: theme.colors.yellow }]}>{offer.name}</Text>
                  <View style={[styles.selectCircle, isPartnerOffer && { borderColor: theme.colors.yellow }]}><View /></View>
                </View>
                <View style={styles.offerPrices}>
                  {isPartnerOffer ? (
                    <Text style={styles.offerDescSmall}>{offer.description}</Text>
                  ) : (
                    <>
                      {offer.prices?.session && <Text style={styles.offerPriceItem}>{offer.prices.session}€ <Text style={styles.offerUnit}>/séance</Text></Text>}
                      {offer.prices?.month && <Text style={styles.offerPriceItem}>{offer.prices.month}€ <Text style={styles.offerUnit}>/mois</Text></Text>}
                      {offer.prices?.year && <Text style={styles.offerPriceItem}>{offer.prices.year}€ <Text style={styles.offerUnit}>/an</Text></Text>}
                      {offer.price && offer.duration && <Text style={styles.offerPriceItem}>{offer.price}€ <Text style={styles.offerUnit}>/ {offer.duration}min</Text></Text>}
                    </>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
          {offers.length === 0 && <Text style={styles.emptyText}>Aucune offre disponible pour le moment.</Text>}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

// --- WIDGET EXPANDABLE ---
const GymExpandableCard = ({ gym }) => {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState('offres');
  const [loadingAction, setLoadingAction] = useState(false);
  const [membershipStatus, setMembershipStatus] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [offerModalVisible, setOfferModalVisible] = useState(false);
  const [liveRating, setLiveRating] = useState(gym.rating || '5.0');
  const startTimeRef = useRef(null);
  const isPartner = ['partner_plus', 'stats_pro'].includes(gym.subscription?.plan);

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, 'gyms', gym.id, 'reviews')), (snap) => {
      const vals = snap.docs.map((d) => Number(d.data().rating) || 0);
      if (vals.length > 0) setLiveRating((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    });
    return () => unsub();
  }, [gym.id]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid, 'memberships', gym.id), (docSnap) => {
      setMembershipStatus(docSnap.exists() ? docSnap.data().status : null);
    });
    return () => unsub();
  }, [gym.id]);

  useEffect(() => {
    let unsubscribe;
    if (expanded) {
      setLoadingReviews(true);
      unsubscribe = onSnapshot(query(collection(db, 'gyms', gym.id, 'reviews'), orderBy('createdAt', 'desc')), (snapshot) => {
        setReviews(snapshot.docs.map((d) => {
          const data = d.data();
          let dateStr = 'Récemment';
          if (data.createdAt?.toDate) dateStr = data.createdAt.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
          return { id: d.id, ...data, formattedDate: dateStr };
        }));
        setLoadingReviews(false);
      });
    }
    return () => { if (unsubscribe) unsubscribe(); };
  }, [expanded, gym.id]);

  useEffect(() => {
    return () => {
      if (expanded && startTimeRef.current) logGymInteraction(gym.id, auth.currentUser?.uid, 'time_spent', { duration: (Date.now() - startTimeRef.current) / 1000, method: 'unmount' });
    };
  }, [expanded, gym.id]);

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (!expanded) {
      setExpanded(true);
      startTimeRef.current = Date.now();
      logGymInteraction(gym.id, auth.currentUser?.uid, 'view', { source: 'discover_list' });
    } else {
      setExpanded(false);
      if (startTimeRef.current) {
        logGymInteraction(gym.id, auth.currentUser?.uid, 'time_spent', { duration: (Date.now() - startTimeRef.current) / 1000 });
        startTimeRef.current = null;
      }
    }
  };

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    if (expanded) logGymInteraction(gym.id, auth.currentUser?.uid, 'tab_click', { tab: tabKey });
  };

  const handleJoinPress = (type) => {
    if (type === 'new') {
      const allOffers = [...(isPartner && gym.partnerOffer ? [{ ...gym.partnerOffer, type: 'partner_offer' }] : []), ...(gym.offers || []), ...(gym.coachingOffers || [])];
      if (allOffers.length > 0) setOfferModalVisible(true);
      else finalizeJoin('new', null);
    } else {
      finalizeJoin('claim', null);
    }
  };

  const finalizeJoin = async (type, selectedOffer) => {
    setOfferModalVisible(false);
    setLoadingAction(true);
    try {
      await joinGymRequest(gym.id, gym.gymName, auth.currentUser, type, selectedOffer?.name ?? null);
      Alert.alert('Succès', type === 'new' ? "Demande d'inscription envoyée !" : 'Demande envoyée !');
    } catch (e) {
      Alert.alert('Erreur', e.message);
    } finally {
      setLoadingAction(false);
    }
  };

  const aggregatedPlanning = (gym.offers || []).flatMap((offer) => (offer.planning || []).map((p) => ({ ...p, sourceOffer: offer.name })));
  const combinedOffersForModal = [...(isPartner && gym.partnerOffer ? [{ ...gym.partnerOffer, type: 'partner_offer' }] : []), ...(gym.offers || []), ...(gym.coachingOffers || [])];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'offres':
        return (
          <View style={styles.tabContainer}>
            {isPartner && gym.partnerOffer && <PartnerOfferCard offer={gym.partnerOffer} />}
            {(gym.offers || []).length > 0 ? gym.offers.map((offer, i) => <OfferDisplayCard key={i} offer={offer} />) : (!isPartner || !gym.partnerOffer) && <Text style={styles.emptyText}>Aucune offre classique disponible.</Text>}
            {(gym.coachingOffers || []).length > 0 && (
              <><Text style={styles.subHeaderLabel}>Coaching Privé</Text>{gym.coachingOffers.map((c, i) => <View key={i} style={styles.offerCard}><Text style={styles.offerTitle}>{c.name}</Text><Text style={styles.offerPriceItem}>{c.price}€ <Text style={styles.offerUnit}>/ {c.duration}min</Text></Text></View>)}</>
            )}
          </View>
        );
      case 'horaires':
        return (
          <View style={styles.tabContainer}>
            {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
              const h = gym.openingHours?.[day];
              const dName = { monday: 'Lundi', tuesday: 'Mardi', wednesday: 'Mercredi', thursday: 'Jeudi', friday: 'Vendredi', saturday: 'Samedi', sunday: 'Dimanche' }[day];
              return <View key={day} style={styles.hourRow}><Text style={styles.hourDay}>{dName}</Text><Text style={[styles.hourTime, !h?.isOpen && styles.closedTime]}>{h?.isOpen ? `${h.open} - ${h.close}` : 'Fermé'}</Text></View>;
            })}
          </View>
        );
      case 'planning': return <View style={styles.tabContainer}>{aggregatedPlanning.length > 0 ? aggregatedPlanning.map((s, i) => <PlanningRow key={i} day={s.day} time={`${s.startTime} - ${s.endTime}`} activity={`${s.activity} (${s.sourceOffer})`} />) : <Text style={styles.emptyText}>Planning non renseigné.</Text>}</View>;
      case 'team': return <View style={styles.tabContainer}>{(gym.coaches || []).length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 20 }}>{gym.coaches.map((c, i) => <CoachDisplayItem key={i} coach={c} />)}</ScrollView> : <Text style={styles.emptyText}>Aucun coach listé.</Text>}</View>;
      case 'avis': return <View style={styles.tabContainer}>{loadingReviews ? <ActivityIndicator color={theme.colors.primary} /> : reviews.length > 0 ? reviews.map((r, i) => <ReviewCard key={i} {...r} />) : <Text style={styles.emptyText}>Aucun avis pour le moment.</Text>}</View>;
      case 'infos': return <View style={styles.tabContainer}><Text style={styles.descText}>{gym.description || 'Aucune description.'}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 15 }}>{(gym.amenities || []).map((a, i) => <View key={i} style={styles.amenityBadge}><Text style={styles.amenityText}>{a}</Text></View>)}</View></View>;
      case 'photos': return <PhotosTab photos={gym.photos} />;
      default: return null;
    }
  };

  return (
    <View style={styles.widgetWrapper}>
      <TouchableOpacity style={styles.mainCard} activeOpacity={0.9} onPress={toggleExpand}>
        {/* RETOUR DU DÉGRADÉ ORIGINAL POUR UN RENDU PROPRE 👇 */}
        <LinearGradient colors={['#2C2C2E', '#1C1C1E']} style={StyleSheet.absoluteFillObject} />
        
        <View style={styles.gymLogoPlaceholder}>
          {gym.logoUrl ? <Image source={{ uri: gym.logoUrl }} style={{ width: '100%', height: '100%', borderRadius: 12 }} /> : <Dumbbell size={28} color={theme.colors.textLight} />}
        </View>
        <View style={styles.cardCenterContent}>
          <View style={styles.badgesRow}>
            <View style={styles.ratingBadge}><Star size={10} color={theme.colors.background} fill={theme.colors.background} /><Text style={styles.ratingText}>{liveRating}</Text></View>
            {isPartner && <LinearGradient colors={['#FFD60A', '#FF9F0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.partnerBadge}><Crown size={10} color={theme.colors.background} fill={theme.colors.background} style={{ marginRight: 3 }} /><Text style={styles.partnerBadgeText}>PARTNER+</Text></LinearGradient>}
            {gym.freeTrials > 0 && <View style={styles.freeTrialBadge}><Text style={styles.freeTrialBadgeText}>ESSAI GRATUIT</Text></View>}
          </View>
          <View style={styles.textContent}>
            <Text style={styles.gymName} numberOfLines={1}>{gym.gymName}</Text>
            <View style={styles.addressRow}><MapPin size={12} color={theme.colors.primary} /><Text style={styles.addressText} numberOfLines={1}>{gym.address}</Text></View>
          </View>
        </View>
        <View style={{ justifyContent: 'center' }}>
          {expanded ? <ChevronUp size={24} color={theme.colors.textLight} /> : <ChevronDown size={24} color={theme.colors.textLight} />}
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.expandedContent}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsWrapper} contentContainerStyle={styles.tabsContent}>
            {[ { key: 'offres', label: 'Offres', icon: Ticket }, { key: 'planning', label: 'Planning', icon: CalendarDays }, { key: 'horaires', label: 'Horaires', icon: Clock }, { key: 'team', label: 'Équipe', icon: Users }, { key: 'photos', label: 'Photos', icon: ImageIcon }, { key: 'avis', label: 'Avis', icon: MessageSquare }, { key: 'infos', label: 'Infos', icon: AlignLeft } ].map((tab) => (
              <TouchableOpacity key={tab.key} style={[styles.tabItem, activeTab === tab.key && styles.activeTabItem]} onPress={() => handleTabChange(tab.key)}>
                <tab.icon size={12} color={activeTab === tab.key ? theme.colors.text : theme.colors.textDim} />
                <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>{tab.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.contentArea}>{renderTabContent()}</View>
          <View style={styles.actionButtonsContainer}>
            {membershipStatus === 'active' ? (
              <TouchableOpacity style={[styles.joinButton, styles.buttonActiveState]} onPress={() => router.push(`/gym-details/${gym.id}`)}>
                <UserCheck size={18} color={theme.colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.joinButtonText, { color: theme.colors.primary }]}>Accès Validé • Voir</Text>
              </TouchableOpacity>
            ) : membershipStatus === 'pending' ? (
              <TouchableOpacity style={[styles.joinButton, styles.buttonPendingState]} disabled>
                <Clock size={18} color={theme.colors.warning} style={{ marginRight: 8 }} />
                <Text style={[styles.joinButtonText, { color: theme.colors.warning }]}>Demande en attente</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity style={styles.joinButton} onPress={() => handleJoinPress('new')} disabled={loadingAction}>
                  {loadingAction ? <ActivityIndicator color={theme.colors.background} /> : <><UserPlus size={18} color={theme.colors.background} style={{ marginRight: 8 }} /><Text style={styles.joinButtonText}>Rejoindre la salle</Text></>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.alreadyMemberButton} onPress={() => handleJoinPress('claim')} disabled={loadingAction}>
                  <Text style={styles.alreadyMemberText}>Je suis déjà membre</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}
      <OfferSelectionModal visible={offerModalVisible} onClose={() => setOfferModalVisible(false)} offers={combinedOffersForModal} onSelect={(offer) => finalizeJoin('new', offer)} />
    </View>
  );
};

// --- ECRAN PRINCIPAL ---
export default function DiscoverScreen() {
  const [viewMode, setViewMode] = useState('list');
  const [search, setSearch] = useState('');
  const [gyms, setGyms] = useState([]);
  const [filteredGyms, setFilteredGyms] = useState([]);
  const [loading, setLoading] = useState(true);

  // States Filtres
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedSports, setSelectedSports] = useState([]);
  const [activeCategory, setActiveCategory] = useState(SPORTS_DATA[0]);
  const [selectedDistance, setSelectedDistance] = useState(50);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [minRating, setMinRating] = useState(0);
  const [workoutDensity, setWorkoutDensity] = useState(null);
  const [priceFrequency, setPriceFrequency] = useState('month');
  const [maxPrice, setMaxPrice] = useState(PRICE_LIMITS.month.max);
  const [showPartnerOnly, setShowPartnerOnly] = useState(false);

  useEffect(() => {
    const fetchGyms = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'gyms'));
        const list = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setGyms(list);
        setFilteredGyms(list);
      } catch (e) { console.error('Erreur fetch gyms:', e); } 
      finally { setLoading(false); }
    };
    fetchGyms();
  }, []);

  const checkFilters = (g) => {
    const lowerSearch = search.toLowerCase();
    const matchSearch = !search || g.gymName?.toLowerCase().includes(lowerSearch) || g.address?.toLowerCase().includes(lowerSearch);
    const matchPartner = !showPartnerOnly || ['partner_plus', 'stats_pro'].includes(g.subscription?.plan);
    const matchRating = (g.rating || 0) >= minRating;
    const matchSport = selectedSports.length === 0 || (g.disciplines && g.disciplines.some((d) => selectedSports.includes(d)));
    
    let matchPrice = true;
    if (maxPrice < PRICE_LIMITS[priceFrequency].max) matchPrice = (g.offers || []).some((o) => parseFloat(o.prices?.[priceFrequency] || 99999) <= maxPrice);
    
    let matchDensity = true;
    if (workoutDensity) {
      const totalSessions = (g.offers || []).reduce((acc, off) => acc + (off.planning?.length || 0), 0);
      matchDensity = totalSessions >= workoutDensity.min && totalSessions <= workoutDensity.max;
    }
    
    const matchAmenities = selectedAmenities.length === 0 || (g.amenities && selectedAmenities.every((a) => g.amenities.includes(a)));
    return matchSearch && matchPartner && matchRating && matchSport && matchPrice && matchAmenities && matchDensity;
  };

  const previewCount = useMemo(() => gyms.filter(checkFilters).length, [gyms, search, selectedSports, maxPrice, workoutDensity, selectedAmenities, minRating, priceFrequency, selectedDistance, showPartnerOnly]);

  const applyFilters = () => {
    setFilteredGyms(gyms.filter(checkFilters));
    setFilterModalVisible(false);
  };

  const toggleSport = (sport) => setSelectedSports((p) => (p.includes(sport) ? p.filter((s) => s !== sport) : [...p, sport]));
  const toggleAmenity = (am) => setSelectedAmenities((p) => (p.includes(am) ? p.filter((a) => a !== am) : [...p, am]));
  const resetFilters = () => { setSelectedSports([]); setMaxPrice(PRICE_LIMITS[priceFrequency].max); setSelectedDistance(50); setWorkoutDensity(null); setSelectedAmenities([]); setMinRating(0); setShowPartnerOnly(false); };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Explorer</Text>
          <Text style={styles.headerSubtitle}>Trouvez votre prochain spot</Text>
          <View style={styles.searchBar}>
            <Search size={20} color={theme.colors.textDim} />
            <TextInput style={styles.searchInput} placeholder="Rechercher une salle, une ville..." placeholderTextColor={theme.colors.textDim} value={search} onChangeText={setSearch} />
            <TouchableOpacity style={[styles.filterIconBtn, (selectedSports.length > 0 || selectedAmenities.length > 0 || workoutDensity || showPartnerOnly) && styles.filterIconBtnActive]} onPress={() => setFilterModalVisible(true)}>
              <Filter size={18} color={(selectedSports.length > 0 || selectedAmenities.length > 0 || workoutDensity || showPartnerOnly) ? theme.colors.background : theme.colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.switchContainer}><Text style={styles.sectionHeaderTitle}>Les salles à la une</Text></View>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <View style={{ flex: 1 }}>
            {viewMode === 'list' ? (
              <FlatList
                data={filteredGyms}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <GymExpandableCard gym={item} />}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={<View style={styles.emptyContainer}><Dumbbell size={40} color={theme.colors.textLight} /><Text style={styles.emptyText}>Aucune salle trouvée.</Text><TouchableOpacity onPress={resetFilters}><Text style={{ color: theme.colors.primary, marginTop: 10 }}>Réinitialiser les filtres</Text></TouchableOpacity></View>}
              />
            ) : (
              <View style={styles.mapContainer}><GymMap gyms={filteredGyms} /></View>
            )}
          </View>
        )}

        <TouchableOpacity style={styles.floatingMapBtn} onPress={() => setViewMode(viewMode === 'list' ? 'map' : 'list')}>
          {viewMode === 'list' ? <MapIcon size={20} color={theme.colors.background} /> : <ListIcon size={20} color={theme.colors.background} />}
          <Text style={styles.floatingMapBtnText}>{viewMode === 'list' ? 'Carte' : 'Liste'}</Text>
        </TouchableOpacity>

        {/* MODAL FILTRES */}
        <Modal visible={filterModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setFilterModalVisible(false)}>
          <View style={styles.modalContentFilter}>
            <View style={styles.modalHeaderFilter}>
              <Text style={styles.modalTitleFilter}>Filtres</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)} style={styles.closeBtnCircle}><X color={theme.colors.text} size={20} /></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
              
              <TouchableOpacity activeOpacity={0.9} onPress={() => setShowPartnerOnly(!showPartnerOnly)} style={[styles.partnerFilterCard, showPartnerOnly && styles.partnerFilterCardActive]}>
                <LinearGradient colors={showPartnerOnly ? ['#FFD60A', '#FF9F0A'] : [theme.colors.card, theme.colors.card]} style={styles.partnerGradientBorder} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <View style={styles.partnerInnerContent}>
                    <View style={styles.partnerIconBox}><Crown size={20} color={showPartnerOnly ? theme.colors.background : theme.colors.yellow} fill={showPartnerOnly ? theme.colors.background : 'none'} /></View>
                    <View style={{ flex: 1 }}><Text style={[styles.partnerTitle, showPartnerOnly && { color: theme.colors.background }]}>Uniquement Partner+</Text><Text style={[styles.partnerSub, showPartnerOnly && { color: 'rgba(0,0,0,0.7)' }]}>Salles certifiées & offres exclusives</Text></View>
                    <View style={[styles.checkBox, showPartnerOnly && { backgroundColor: theme.colors.background, borderColor: theme.colors.background }]}>{showPartnerOnly && <Check size={14} color={theme.colors.yellow} strokeWidth={4} />}</View>
                  </View>
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.sectionContainer}>
                <Text style={styles.filterLabel}>Note minimum</Text>
                <View style={styles.starRatingContainer}>
                  {[1, 2, 3, 4, 5].map((r) => (
                    <TouchableOpacity key={r} onPress={() => setMinRating(minRating === r ? 0 : r)} activeOpacity={0.7}>
                      <Star size={36} color={r <= minRating ? theme.colors.yellow : theme.colors.border} fill={r <= minRating ? theme.colors.yellow : 'transparent'} style={{ marginHorizontal: 6 }} />
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.ratingFeedback}>{minRating > 0 ? `${minRating} étoiles et plus` : 'Toutes les notes'}</Text>
              </View>
              <View style={styles.separator} />
              
              <View style={styles.sectionContainer}>
                <Text style={styles.filterLabel}>Budget Maximum</Text>
                <View style={styles.segmentedControl}>
                  {['session', 'month', 'year'].map((key) => (
                    <TouchableOpacity key={key} style={[styles.segmentBtn, priceFrequency === key && styles.segmentBtnActive]} onPress={() => { setPriceFrequency(key); setMaxPrice(PRICE_LIMITS[key].max); }}>
                      <Text style={[styles.segmentText, priceFrequency === key && styles.segmentTextActive]}>{PRICE_LIMITS[key].label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={styles.sliderWrapper}>
                  <Text style={styles.priceValueDisplay}>{maxPrice >= PRICE_LIMITS[priceFrequency].max ? 'Illimité' : `< ${maxPrice}€`}</Text>
                  <CustomSlider value={maxPrice} max={PRICE_LIMITS[priceFrequency].max} onValueChange={setMaxPrice} />
                  <View style={styles.priceLabels}><Text style={styles.priceBound}>0€</Text><Text style={styles.priceBound}>{PRICE_LIMITS[priceFrequency].max}€+</Text></View>
                </View>
              </View>
              <View style={styles.separator} />

              <View style={styles.sectionContainer}>
                <Text style={styles.filterLabel}>Sports & Activités</Text>
                <Text style={styles.subFilterLabel}>Catégories Principales</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContent}>
                  {SPORTS_DATA.map((cat) => {
                    const Icon = cat.icon; const isCatActive = activeCategory.id === cat.id;
                    return (
                      <TouchableOpacity key={cat.id} style={[styles.filterChip, isCatActive && { backgroundColor: cat.color, borderColor: cat.color }]} onPress={() => setActiveCategory(cat)}>
                        <Icon size={16} color={isCatActive ? theme.colors.background : cat.color} />
                        <Text style={[styles.filterText, { color: isCatActive ? theme.colors.background : theme.colors.textDim }]}>{cat.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <Text style={styles.subFilterLabel}>Disciplines Spécifiques</Text>
                <View style={styles.subSportsGrid}>
                  {activeCategory.subSports.map((sport) => {
                    const isActive = selectedSports.includes(sport);
                    return (
                      <TouchableOpacity key={sport} style={[styles.filterChip, isActive && { backgroundColor: activeCategory.color, borderColor: activeCategory.color }]} onPress={() => toggleSport(sport)}>
                        <Text style={[styles.filterText, { color: isActive ? theme.colors.background : theme.colors.textDim }]}>{sport}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={styles.separator} />

              <View style={styles.sectionContainer}>
                <Text style={styles.filterLabel}>Distance (Ville)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContent}>
                  {DISTANCE_OPTIONS.map((km) => (
                    <TouchableOpacity key={km} style={[styles.filterChip, selectedDistance === km && styles.filterChipActiveGreen]} onPress={() => setSelectedDistance(km)}>
                      <Text style={[styles.filterText, selectedDistance === km && styles.filterTextActiveBlack]}>{km} km</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.sectionContainer}>
                <Text style={styles.filterLabel}>Services</Text>
                <View style={styles.subSportsGrid}>
                  {AMENITIES_LIST.map((am) => (
                    <TouchableOpacity key={am} style={[styles.filterChip, selectedAmenities.includes(am) && styles.filterChipActiveGreen]} onPress={() => toggleAmenity(am)}>
                      <Text style={[styles.filterText, selectedAmenities.includes(am) && styles.filterTextActiveBlack]}>{am}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooterFilter}>
              <TouchableOpacity onPress={resetFilters} style={styles.resetBtnFilter}><Text style={styles.resetBtnTextFilter}>Tout effacer</Text></TouchableOpacity>
              <TouchableOpacity style={styles.applyBtnFilter} onPress={applyFilters}><Text style={styles.applyBtnTextFilter}>Afficher {previewCount} résultats</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: { padding: 20 },
  headerTitle: { fontSize: 32, fontWeight: '800', color: theme.colors.text, marginBottom: 15 },
  headerSubtitle: { fontSize: 14, color: theme.colors.textDim, marginBottom: 16 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, borderRadius: 16, paddingHorizontal: 16, height: 50, borderWidth: 1, borderColor: theme.colors.border },
  searchInput: { flex: 1, marginLeft: 12, color: theme.colors.text, fontSize: 16 },
  filterIconBtn: { padding: 8, backgroundColor: theme.colors.primaryTransparent, borderRadius: 8 },
  filterIconBtnActive: { backgroundColor: theme.colors.primary },
  sectionHeaderTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.text, marginBottom: 10, marginTop: 10 },
  listContent: { padding: 20, paddingBottom: 100, gap: 20 },
  emptyText: { color: theme.colors.textLight, fontStyle: 'italic', fontSize: 14, textAlign: 'center', marginTop: 20 },
  widgetWrapper: { backgroundColor: theme.colors.card, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.border },
  mainCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, minHeight: 110 },
  gymLogoPlaceholder: { width: 70, height: 70, borderRadius: 12, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, marginRight: 16 },
  cardCenterContent: { flex: 1, gap: 8, justifyContent: 'center', marginRight: 8 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.text, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, gap: 4 },
  ratingText: { fontSize: 10, fontWeight: '800', color: theme.colors.background },
  freeTrialBadge: { backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  freeTrialBadgeText: { fontSize: 9, fontWeight: '900', color: theme.colors.text },
  partnerBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  partnerBadgeText: { fontSize: 9, fontWeight: '900', color: theme.colors.background },
  textContent: { gap: 4 },
  gymName: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressText: { color: theme.colors.textDim, fontSize: 12 },
  expandedContent: { backgroundColor: '#161618', borderTopWidth: 1, borderTopColor: theme.colors.border },
  tabsWrapper: { borderBottomWidth: 1, borderBottomColor: theme.colors.border, maxHeight: 50 },
  tabsContent: { paddingHorizontal: 16, alignItems: 'center', gap: 10 },
  tabItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderRadius: 16, gap: 6 },
  activeTabItem: { borderBottomWidth: 2, borderBottomColor: theme.colors.text, borderRadius: 0 },
  tabText: { color: theme.colors.textDim, fontSize: 12, fontWeight: '600' },
  activeTabText: { color: theme.colors.text, fontWeight: '700' },
  contentArea: { padding: 16, minHeight: 100 },
  tabContainer: { gap: 10 },
  subHeaderLabel: { color: theme.colors.textDim, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 10, marginBottom: 5 },
  offerCard: { backgroundColor: theme.colors.border, padding: 12, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: theme.colors.border },
  offerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  offerTitle: { color: theme.colors.text, fontWeight: '700', fontSize: 14, flex: 1 },
  offerPrices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  offerPriceItem: { color: theme.colors.primary, fontWeight: '700', fontSize: 13 },
  offerUnit: { color: theme.colors.textDim, fontSize: 11, fontWeight: '400' },
  offerDetail: { color: theme.colors.textDim, fontSize: 11, marginTop: 6, fontStyle: 'italic' },
  partnerOfferWrapper: { marginBottom: 15 },
  partnerOfferCard: { borderRadius: 16, padding: 16, borderWidth: 1, borderColor: theme.colors.yellow },
  partnerHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  partnerIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255, 214, 10, 0.15)', justifyContent: 'center', alignItems: 'center' },
  partnerBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.colors.yellow, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  partnerBadgeText: { color: theme.colors.background, fontSize: 10, fontWeight: '800' },
  partnerMainTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  partnerDesc: { color: theme.colors.textDim, fontSize: 13, lineHeight: 18, marginBottom: 10 },
  partnerFooterLine: { height: 2, width: 40, backgroundColor: theme.colors.yellow, borderRadius: 1 },
  actionButtonsContainer: { padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  joinButton: { flexDirection: 'row', height: 50, backgroundColor: theme.colors.primary, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  joinButtonText: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
  alreadyMemberButton: { flexDirection: 'row', height: 50, backgroundColor: theme.colors.border, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  alreadyMemberText: { color: theme.colors.text, fontSize: 14, fontWeight: '600' },
  buttonActiveState: { backgroundColor: theme.colors.primaryTransparent, borderWidth: 1, borderColor: theme.colors.primary },
  buttonPendingState: { backgroundColor: 'rgba(255, 159, 10, 0.15)', borderWidth: 1, borderColor: theme.colors.warning },
  modalContentFilter: { flex: 1, backgroundColor: theme.colors.background },
  modalHeaderFilter: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: theme.colors.border, position: 'relative' },
  modalTitleFilter: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  closeBtnCircle: { position: 'absolute', left: 20, padding: 8, borderRadius: 20, backgroundColor: theme.colors.border },
  sectionContainer: { marginBottom: 10 },
  filterLabel: { color: theme.colors.text, fontSize: 20, fontWeight: '700', marginBottom: 16, marginTop: 10 },
  subFilterLabel: { color: theme.colors.text, fontSize: 12, fontWeight: '600', marginTop: 15, marginBottom: 8 },
  separator: { height: 1, backgroundColor: theme.colors.border, marginVertical: 20 },
  starRatingContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  ratingFeedback: { textAlign: 'center', color: theme.colors.textDim, fontSize: 14, fontWeight: '500' },
  segmentedControl: { flexDirection: 'row', backgroundColor: theme.colors.border, borderRadius: 30, padding: 4, marginBottom: 20 },
  segmentBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 24 },
  segmentBtnActive: { backgroundColor: theme.colors.primary },
  segmentText: { color: theme.colors.textDim, fontWeight: '600', fontSize: 13 },
  segmentTextActive: { color: theme.colors.background, fontWeight: '800' },
  sliderWrapper: { paddingHorizontal: 10 },
  priceValueDisplay: { color: theme.colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 15 },
  sliderContainer: { height: 40, justifyContent: 'center' },
  sliderTrack: { height: 4, backgroundColor: theme.colors.border, borderRadius: 2, position: 'absolute', width: '100%' },
  sliderFill: { height: 4, backgroundColor: theme.colors.primary, borderRadius: 2, position: 'absolute' },
  sliderThumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.text, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)', position: 'absolute', top: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 5 },
  priceLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 0 },
  priceBound: { color: theme.colors.textLight, fontSize: 12 },
  modalFooterFilter: { position: 'absolute', bottom: 0, width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingBottom: 40, backgroundColor: theme.colors.background, borderTopWidth: 1, borderTopColor: theme.colors.border },
  applyBtnFilter: { backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
  applyBtnTextFilter: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
  resetBtnFilter: { paddingVertical: 12 },
  resetBtnTextFilter: { color: theme.colors.text, fontSize: 16, fontWeight: '600', textDecorationLine: 'underline' },
  chipsScrollContent: { gap: 10, paddingVertical: 4 },
  filterChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, height: 42, borderRadius: 22, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: 'transparent', minWidth: 90 },
  filterChipActiveGreen: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary, borderWidth: 1 },
  filterText: { fontSize: 13, fontWeight: '600', color: theme.colors.textDim },
  filterTextActiveBlack: { color: theme.colors.background, fontWeight: '800' },
  subSportsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  partnerFilterCard: { borderRadius: 16, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,214,10,0.3)' },
  partnerFilterCardActive: { borderColor: theme.colors.yellow },
  partnerGradientBorder: { padding: 1 },
  partnerInnerContent: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, padding: 12, borderRadius: 15, gap: 12 },
  partnerIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255, 214, 10, 0.15)', justifyContent: 'center', alignItems: 'center' },
  partnerTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  partnerSub: { color: theme.colors.textDim, fontSize: 11, marginTop: 2 },
  checkBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center' },
  floatingMapBtn: { position: 'absolute', bottom: 30, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 30, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 10, zIndex: 999 },
  floatingMapBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 14 },
  mapContainer: { flex: 1, marginHorizontal: 10, marginBottom: 80, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.border },
  switchContainer: { paddingHorizontal: 20, marginBottom: 10 },
  hourRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  hourDay: { color: theme.colors.textDim, fontSize: 13 },
  hourTime: { color: theme.colors.text, fontWeight: '600', fontSize: 13 },
  closedTime: { color: theme.colors.danger },
  reviewCard: { backgroundColor: theme.colors.border, borderRadius: 12, padding: 12, marginBottom: 10 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  reviewUser: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  reviewAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  reviewAvatarText: { color: theme.colors.text, fontWeight: '700', fontSize: 12 },
  reviewName: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
  reviewDate: { color: theme.colors.textDim, fontSize: 10 },
  starsRow: { flexDirection: 'row', gap: 2 },
  reviewComment: { color: theme.colors.textDim, fontSize: 12, lineHeight: 18 },
  descText: { color: theme.colors.textDim, fontSize: 13, lineHeight: 20 },
  amenityBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: theme.colors.border },
  amenityText: { color: theme.colors.textDim, fontSize: 11, fontWeight: '600' },
  planningRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  planningTimeBadge: { backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  planningTimeText: { color: theme.colors.primary, fontSize: 10, fontWeight: '800' },
  planningActivity: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  planningHours: { color: theme.colors.textDim, fontSize: 12 },
  coachCardHorizontal: { width: 120, alignItems: 'center', backgroundColor: theme.colors.border, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border },
  coachAvatarLarge: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 8, overflow: 'hidden' },
  coachAvatarImg: { width: '100%', height: '100%' },
  coachInitialsLarge: { color: theme.colors.background, fontWeight: '800', fontSize: 24 },
  coachNameLarge: { color: theme.colors.text, fontWeight: '700', fontSize: 14, textAlign: 'center', marginBottom: 2 },
  coachSpecialtyLarge: { color: theme.colors.textDim, fontSize: 11, textAlign: 'center' },
  emptyContainer: { alignItems: 'center', marginTop: 60 },
  modalOverlayCenter: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'center', alignItems: 'center' },
  modalContentSmall: { backgroundColor: theme.colors.card, borderRadius: 24, padding: 24, width: '90%', maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  offerSelectCard: { backgroundColor: theme.colors.border, padding: 16, borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: theme.colors.border },
  offerSelectCardPartner: { backgroundColor: 'rgba(255, 214, 10, 0.1)', borderColor: theme.colors.yellow },
  modalPartnerBadge: { position: 'absolute', top: -10, right: 15, backgroundColor: theme.colors.yellow, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  modalPartnerBadgeText: { color: theme.colors.background, fontSize: 9, fontWeight: '800' },
  offerSelectTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  selectCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: theme.colors.primary },
  offerPrices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  offerPriceItem: { color: theme.colors.primary, fontSize: 14, fontWeight: '800' },
  offerUnit: { color: theme.colors.textDim, fontSize: 12, fontWeight: '400' },
  offerDescSmall: { color: theme.colors.textDim, fontSize: 12, fontStyle: 'italic' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridPhoto: { width: (width - 48 - 20) / 3, height: (width - 48 - 20) / 3, borderRadius: 12, backgroundColor: '#000' },
});