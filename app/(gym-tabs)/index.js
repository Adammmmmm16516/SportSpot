/* ========================= app/(gym-tabs)/index.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import {
  Calendar, Clock, Users, ChevronDown, ChevronUp, CheckCircle, User, Bell,
  Trophy, BarChart3, Edit2, X, Star, MessageSquare, Hourglass, ShoppingBag,
  ArrowRight, Check, QrCode,
} from 'lucide-react-native';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity,
  View, LayoutAnimation, Platform, UIManager, ActivityIndicator, Dimensions,
  Modal, Image, FlatList, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { auth, db } from '../../src/config/firebase';
import { doc, collection, query, where, onSnapshot, updateDoc, orderBy } from 'firebase/firestore';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { CameraView, useCameraPermissions } from 'expo-camera';

import RevenueDashboard from '../../src/components/stats/RevenueDashboard';
import AttendanceDashboard from '../../src/components/stats/AttendanceDashboard';
import MerchDashboard from '../../src/components/stats/MerchDashboard';
import PerformanceDashboard from '../../src/components/stats/PerformanceDashboard';
import ReviewsDashboard from '../../src/components/stats/ReviewsDashboard';
import SocialsDashboard from '../../src/components/stats/SocialsDashboard';
import VisibilityDashboard from '../../src/components/stats/VisibilityDashboard';

import { notifyGym } from '../../src/utils/notificationHelper';
import { theme } from '../../src/theme/theme';
import { validateQRPass, processMerchTransaction, assignCoachesToSession } from '../../src/services/gymService';
import { useGymDashboard } from '../../src/hooks/useGymDashboard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- UTILITAIRES ---
const getTimeAgo = (timestamp) => {
  if (!timestamp) return "À l'instant";
  const now = new Date();
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const diff = (now - date) / 1000;
  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} j`;
};

const generateSessionId = (gymId, dayName, time, activity) => {
  const cleanStr = (str) => (str || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return `${cleanStr(gymId)}_${cleanStr(dayName)}_${cleanStr(time)}_${cleanStr(activity)}`;
};

// --- COMPOSANTS UI ---

const ScannerModal = ({ visible, onClose, gymData }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState(null);

  useEffect(() => {
    if (visible) {
      setScanned(false);
      setScanResult(null);
    }
  }, [visible]);

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <Modal visible={visible} transparent animationType="fade">
        <View style={styles.scannerOverlay}>
          <View style={styles.permissionContent}>
            <Text style={styles.permissionText}>Nous avons besoin de la caméra pour scanner les pass membres.</Text>
            <TouchableOpacity onPress={requestPermission} style={styles.permissionBtn}>
              <Text style={styles.permissionBtnText}>Autoriser la caméra</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ marginTop: 20, padding: 10 }}>
              <Text style={{ color: theme.colors.textDim, fontWeight: '600' }}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  const handleBarCodeScanned = async ({ data }) => {
    setScanned(true);
    setLoading(true);
    try {
      const result = await validateQRPass(auth.currentUser.uid, gymData, data);
      setScanResult(result);
    } catch (e) {
      Alert.alert('Scan Refusé', e.message);
      setTimeout(() => setScanned(false), 2000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.scannerOverlay}>
        <View style={styles.scannerHeader}>
          <Text style={styles.scannerTitle}>Scanner un Pass</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeScannerBtn}>
            <X size={24} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {scanResult ? (
          <View style={styles.scanSuccessContainer}>
            <View style={styles.successIconCircle}>
              <Check size={40} color={theme.colors.background} strokeWidth={3} />
            </View>

            {scanResult.photo ? (
              <Image source={{ uri: scanResult.photo }} style={styles.scanResultImg} />
            ) : (
              <View style={styles.scanResultPlaceholder}>
                <Text style={styles.scanResultLetter}>{scanResult.name[0].toUpperCase()}</Text>
              </View>
            )}

            <Text style={styles.scanResultName}>{scanResult.name}</Text>
            <Text style={styles.scanResultSub}>Accès validé avec succès</Text>

            <View style={styles.scanCountBadge}>
              <BarChart3 size={16} color={theme.colors.primary} />
              <Text style={styles.scanCountText}>
                {scanResult.count} / {scanResult.limit} passage(s) utilisé(s) {scanResult.freqLabel}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.rescanBtn}
              onPress={() => {
                setScanResult(null);
                setScanned(false);
              }}
            >
              <QrCode size={18} color={theme.colors.background} />
              <Text style={styles.rescanBtnText}>Scanner un autre pass</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraContainer}>
            <CameraView
              style={StyleSheet.absoluteFillObject}
              facing="back"
              onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            />
            <View style={styles.targetBox} />
            <View style={styles.instructionOverlay}>
              <Text style={styles.scannerInstruction}>Placez le QR Code au centre</Text>
            </View>
          </View>
        )}

        {loading && (
          <View style={styles.loadingScannerOverlay}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingScannerText}>Validation en cours...</Text>
          </View>
        )}
      </View>
    </Modal>
  );
};

const FavoriteDashboardCard = ({ type, data, offers, merchCatalog }) => {
  const [expanded, setExpanded] = useState(true);

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  const getTitle = () => {
    switch (type) {
      case 'revenue': return 'Revenus';
      case 'attendance': return 'Assiduité';
      case 'performance': return 'Sport';
      case 'merch': return 'Merch';
      case 'reviews': return 'Avis';
      case 'visibility': return 'Visibilité';
      case 'socials': return 'Réseaux';
      default: return type.charAt(0).toUpperCase() + type.slice(1);
    }
  };

  const getIcon = () => {
    switch (type) {
      case 'revenue': return <BarChart3 size={18} color={theme.colors.primary} />;
      case 'attendance': return <Users size={18} color={theme.colors.info} />;
      case 'performance': return <Trophy size={18} color={theme.colors.yellow} />;
      case 'merch': return <ShoppingBag size={18} color={theme.colors.purple} />;
      case 'reviews': return <Star size={18} color={theme.colors.yellow} />;
      case 'visibility': return <CheckCircle size={18} color="#5AC8FA" />;
      case 'socials': return <MessageSquare size={18} color={theme.colors.warning} />;
      default: return <Star size={18} color={theme.colors.text} />;
    }
  };

  const commonProps = {
    trackers: data || [],
    viewMode: 'monthly',
    selectedDate: new Date(),
    gymOffers: offers || [],
    merchCatalog: merchCatalog || [],
  };

  return (
    <View style={styles.favContainerTransparent}>
      <TouchableOpacity style={styles.favHeaderSimple} onPress={toggleExpand} activeOpacity={0.8}>
        <View style={styles.favTitleRow}>
          {getIcon()}
          <Text style={styles.favTitleSimple}>{getTitle()}</Text>
          <View style={styles.favBadgeSmall}>
            <Text style={styles.favBadgeTextSmall}>FAVORI</Text>
          </View>
        </View>
        {expanded ? (
          <ChevronUp size={18} color={theme.colors.textLight} />
        ) : (
          <ChevronDown size={18} color={theme.colors.textLight} />
        )}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.favContentWrapper}>
          {type === 'revenue' && <RevenueDashboard {...commonProps} />}
          {type === 'attendance' && <AttendanceDashboard {...commonProps} />}
          {type === 'merch' && <MerchDashboard {...commonProps} />}
          {type === 'performance' && <PerformanceDashboard {...commonProps} />}
          {type === 'reviews' && <ReviewsDashboard {...commonProps} />}
          {type === 'socials' && <SocialsDashboard {...commonProps} />}
          {type === 'visibility' && <VisibilityDashboard {...commonProps} />}
        </View>
      )}
    </View>
  );
};

const ActionCarousel = ({ requests, orders, chats, onProcessOrder }) => {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const flatListRef = useRef(null);

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  const slides = [
    { id: 'requests', title: 'Adhésions', count: requests.length, color: theme.colors.primary, icon: User, data: requests, link: '/students?initialTab=requests', empty: 'Aucune demande.' },
    { id: 'orders', title: 'Commandes', count: orders.length, color: theme.colors.purple, icon: ShoppingBag, data: orders, link: '/stats', empty: 'Aucune commande.' },
    { id: 'chats', title: 'Messages', count: chats.length, color: theme.colors.info, icon: MessageSquare, data: chats, link: null, empty: 'Aucun message.' },
  ];

  const onViewRef = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) setActiveIndex(viewableItems[0].index);
  });

  const renderItem = ({ item }) => {
    const Icon = item.icon;
    return (
      <View style={[styles.actionCard, !expanded && styles.actionCardCollapsed]}>
        <TouchableOpacity style={styles.actionHeader} onPress={toggleExpand} activeOpacity={0.9}>
          <View style={[styles.actionIconBg, { backgroundColor: `${item.color}20` }]}>
            <Icon size={16} color={item.color} />
          </View>
          <Text style={styles.actionTitle}>{item.title}</Text>
          {item.count > 0 && (
            <View style={[styles.actionBadge, { backgroundColor: item.color }]}>
              <Text style={styles.actionBadgeText}>{item.count}</Text>
            </View>
          )}
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {expanded ? <ChevronUp size={16} color={theme.colors.textLight} /> : <ChevronDown size={16} color={theme.colors.textLight} />}
          </View>
        </TouchableOpacity>

        {expanded && (
          <View style={styles.actionList}>
            {item.data.length === 0 ? (
              <Text style={styles.emptyActionText}>{item.empty}</Text>
            ) : (
              item.data.slice(0, 4).map((obj, i) => (
                <View key={i} style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.actionRowLeft}
                    onPress={() => {
                      if (item.id === 'chats') router.push(`/chat/${obj.id}?userName=${obj.userName}`);
                      else if (item.link && item.id !== 'orders') router.push(item.link);
                    }}
                    disabled={item.id === 'orders'}
                  >
                    {obj.userPhoto ? (
                      <Image source={{ uri: obj.userPhoto }} style={styles.actionAvatar} />
                    ) : (
                      <View style={[styles.actionAvatar, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                        <Text style={{ color: theme.colors.text, fontWeight: 'bold' }}>
                          {(obj.userName || obj.userData?.firstName || '?')?.[0]}
                        </Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.actionRowName} numberOfLines={1}>
                        {item.id === 'requests' ? `${obj.userData?.firstName || 'Inconnu'} ${obj.userData?.lastName || ''}` : obj.userName}
                      </Text>
                      <Text style={styles.actionRowSub} numberOfLines={1}>
                        {item.id === 'orders' ? `${obj.itemName} • ${obj.size}` : item.id === 'chats' ? obj.lastMessage || 'Nouveau message' : `Souhaite rejoindre`}
                      </Text>
                      {item.id === 'orders' && (
                        <Text style={{ color: theme.colors.purple, fontSize: 10, fontWeight: '700', marginTop: 2 }}>
                          {obj.price}€
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>

                  {item.id === 'orders' ? (
                    <View style={styles.orderActions}>
                      <TouchableOpacity style={[styles.miniBtn, { backgroundColor: theme.colors.dangerTransparent }]} onPress={() => onProcessOrder(obj, 'reject')}>
                        <X size={14} color={theme.colors.danger} />
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.miniBtn, { backgroundColor: theme.colors.primaryTransparent }]} onPress={() => onProcessOrder(obj, 'accept')}>
                        <Check size={14} color={theme.colors.primary} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity onPress={() => {
                      if (item.id === 'chats') router.push(`/chat/${obj.id}?userName=${obj.userName}`);
                      else if (item.link) router.push(item.link);
                    }}>
                      <ArrowRight size={14} color={theme.colors.textLight} />
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.carouselWrapper, !expanded && styles.carouselWrapperCollapsed]}>
      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewRef.current}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        contentContainerStyle={{ gap: 0 }}
      />
      <View style={[styles.paginationDots, !expanded && styles.paginationDotsFloating]}>
        {slides.map((s, i) => (
          <View key={s.id} style={[styles.dot, i === activeIndex ? { backgroundColor: s.color, width: 20 } : {}]} />
        ))}
      </View>
    </View>
  );
};

const CoachPickerModal = ({ visible, onClose, coaches, selectedCoaches = [], onSave }) => {
  const [currentSelection, setCurrentSelection] = useState([]);
  useEffect(() => { setCurrentSelection(selectedCoaches || []); }, [visible, selectedCoaches]);
  
  const toggleCoach = (coachName) => {
    if (currentSelection.includes(coachName)) setCurrentSelection(currentSelection.filter((c) => c !== coachName));
    else setCurrentSelection([...currentSelection, coachName]);
  };
  
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Gérer l'encadrement</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
          {!coaches || coaches.length === 0 ? (
            <Text style={styles.emptyTextModal}>Aucun coach configuré.</Text>
          ) : (
            <FlatList
              data={coaches}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ gap: 12, paddingBottom: 20 }}
              renderItem={({ item }) => {
                const isSelected = currentSelection.includes(item.name);
                return (
                  <TouchableOpacity style={[styles.coachItem, isSelected && styles.coachItemSelected]} onPress={() => toggleCoach(item.name)}>
                    <View style={styles.coachItemAvatar}>
                      {item.image ? (
                        <Image source={{ uri: item.image }} style={{ width: '100%', height: '100%' }} />
                      ) : (
                        <Text style={{ color: theme.colors.background, fontWeight: '700' }}>{item.name[0]}</Text>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.coachItemName, isSelected && { color: theme.colors.primary }]}>{item.name}</Text>
                      <Text style={styles.coachItemSpec}>{item.specialty}</Text>
                    </View>
                    {isSelected ? (
                      <CheckCircle size={20} color={theme.colors.primary} fill={theme.colors.primaryTransparent} />
                    ) : (
                      <View style={styles.uncheckedCircle} />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          )}
          <TouchableOpacity style={styles.saveCoachBtn} onPress={() => onSave(currentSelection)}>
            <Text style={styles.saveCoachBtnText}>Valider ({currentSelection.length})</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const AffluenceWidget = ({ forecastData, openingHours }) => {
  const todayKey = useMemo(() => {
    const daysEn = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return daysEn[new Date().getDay()];
  }, []);
  const activeSlots = useMemo(() => {
    const hours = openingHours?.[todayKey];
    if (!hours || !hours.isOpen) return ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
    const start = parseInt(hours.open.split(':')[0]);
    const end = parseInt(hours.close.split(':')[0]);
    const slots = [];
    for (let hour = start; hour < end; hour += 2) slots.push(hour < 10 ? `0${hour}:00` : `${hour}:00`);
    return slots;
  }, [openingHours, todayKey]);
  
  const chartHeight = 100;
  const slotWidth = 75;
  const chartWidth = activeSlots.length * slotWidth;
  const maxCount = Math.max(...Object.values(forecastData), 5);
  const points = activeSlots.map((slot, index) => {
    const count = forecastData[slot] || 0;
    const x = index * slotWidth + slotWidth / 2;
    const y = chartHeight - (count / maxCount) * (chartHeight - 30) - 15;
    return { x, y, count, slot };
  });
  
  const createPath = () => {
    if (points.length === 0) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return d;
  };
  
  const createFillPath = () => {
    const linePath = createPath();
    if (!linePath) return '';
    return `${linePath} L ${points[points.length - 1].x} ${chartHeight} L ${points[0].x} ${chartHeight} Z`;
  };
  
  return (
    <View style={styles.affluenceWrapper}>
      <View style={styles.sectionHeaderRow}>
        <BarChart3 size={18} color={theme.colors.primary} />
        <Text style={styles.sectionTitle}>Prévisions d'affluence</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10 }}>
        <View style={{ width: chartWidth, height: chartHeight + 40 }}>
          <Svg width={chartWidth} height={chartHeight}>
            <Defs>
              <SvgGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.colors.primary} stopOpacity="0.3" />
                <Stop offset="1" stopColor={theme.colors.primary} stopOpacity="0" />
              </SvgGradient>
            </Defs>
            <Path d={createFillPath()} fill="url(#grad)" />
            <Path d={createPath()} fill="none" stroke={theme.colors.primary} strokeWidth="3" strokeLinecap="round" />
            {points.map((p, i) => {
              const isCurrent = parseInt(p.slot.split(':')[0]) === new Date().getHours();
              return (
                <React.Fragment key={i}>
                  <Circle cx={p.x} cy={p.y} r="4" fill={isCurrent ? theme.colors.text : theme.colors.primary} />
                  {p.count > 0 && (
                    <View style={[styles.pointBadge, { left: p.x - 10, top: p.y - 25 }]}>
                      <Text style={styles.pointBadgeText}>{p.count}</Text>
                    </View>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={styles.chartLabelsRow}>
            {activeSlots.map((slot, i) => (
              <Text key={i} style={[styles.chartLabel, { width: slotWidth }]}>{slot}</Text>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const SessionWidget = ({ session, attendances, onManageCoaches, totalEnrolled }) => {
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const isCoaching = session.type === 'coaching';

  const sessionParticipants = isCoaching
    ? session.status === 'confirmed' ? [{ userName: session.studentName, checkInTime: null, userPhoto: session.userPhoto }] : []
    : attendances.filter((a) => {
        const activityMatch = a.activity && session.activity && a.activity.trim().toLowerCase() === session.activity.trim().toLowerCase();
        const timeMatch = a.time === session.startTime;
        return timeMatch && activityMatch && (a.status === 'present' || a.status === 'late');
      });

  const CAPACITY = isCoaching ? 1 : totalEnrolled || 0;
  const registeredCount = sessionParticipants.length;
  let statusColor = theme.colors.primary;
  if (isCoaching) statusColor = theme.colors.purple;
  else if (registeredCount >= CAPACITY && CAPACITY > 0) statusColor = theme.colors.danger;
  
  const coachesList = Array.isArray(session.coaches) ? session.coaches : session.coach ? [session.coach] : [];
  const hasCoaches = coachesList.length > 0;
  
  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || isCoaching) return;
    const syncSessionId = generateSessionId(user.uid, session.day, session.startTime, session.activity);
    const q = query(collection(db, 'gyms', user.uid, 'sessionReviews'), where('sessionId', '==', syncSessionId), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), (err) => console.log(err));
    return () => unsub();
  }, [session, isCoaching]);

  const toggleLateStatus = async (attendanceId, currentStatus) => {
    const user = auth.currentUser;
    if (!user || !attendanceId) return;
    try {
      await updateDoc(doc(db, 'gyms', user.uid, 'attendances', attendanceId), { status: currentStatus === 'late' ? 'present' : 'late' });
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de mettre à jour le statut.');
    }
  };

  const handleSendNotification = () => {
    Alert.alert('Notification', `Envoyer un rappel aux ${registeredCount} participants ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Envoyer', onPress: () => notifyGym(auth.currentUser.uid, `Rappel: ${session.activity}`, 'Le cours commence bientôt !') },
    ]);
  };

  return (
    <View style={styles.widgetWrapper}>
      <TouchableOpacity
        style={[styles.widgetContainer, expanded && styles.widgetContainerExpanded, { borderLeftColor: statusColor }]}
        onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setExpanded(!expanded); }}
        activeOpacity={0.7}
      >
        <View style={styles.timeColumn}>
          <Text style={styles.startTime}>{session.startTime}</Text>
          <Text style={styles.endTime}>{session.endTime}</Text>
        </View>
        <View style={styles.infoColumn}>
          <Text style={styles.activityTitle} numberOfLines={1}>{session.activity}</Text>
          <Text style={styles.coachName}>{isCoaching ? session.studentName : (session.sourceOffer || 'Cours Collectif')}</Text>
          <View style={styles.statusIndicatorRow}>
            {isCoaching ? (
              session.status === 'confirmed' ? (
                <View style={[styles.statusTag, { backgroundColor: theme.colors.primaryTransparent }]}>
                  <CheckCircle size={10} color={theme.colors.primary} />
                  <Text style={[styles.statusTagText, { color: theme.colors.primary }]}>CONFIRMÉ</Text>
                </View>
              ) : (
                <View style={[styles.statusTag, { backgroundColor: theme.colors.warningTransparent }]}>
                  <Hourglass size={10} color={theme.colors.warning} />
                  <Text style={[styles.statusTagText, { color: theme.colors.warning }]}>EN ATTENTE</Text>
                </View>
              )
            ) : (
              <>
                <View style={[styles.statusDotSmall, { backgroundColor: hasCoaches ? theme.colors.primary : theme.colors.danger }]} />
                <Text style={[styles.statusTextSmall, { color: hasCoaches ? theme.colors.primary : theme.colors.danger }]}>
                  {hasCoaches ? 'Coach assigné' : 'Coach non assigné'}
                </Text>
              </>
            )}
          </View>
        </View>
        <View style={styles.statusColumn}>
          {!isCoaching && averageRating && (
            <View style={styles.ratingPill}>
              <Star size={10} color={theme.colors.yellow} fill={theme.colors.yellow} />
              <Text style={styles.ratingText}>{averageRating}</Text>
            </View>
          )}
          {!isCoaching && (
            <View style={[styles.badgePill, { backgroundColor: statusColor + '15' }]}>
              <Text style={[styles.badgeText, { color: statusColor }]}>{registeredCount}/{CAPACITY}</Text>
            </View>
          )}
          {isCoaching && (
            <View style={[styles.badgePill, { backgroundColor: statusColor + '15' }]}>
              <User size={12} color={statusColor} />
            </View>
          )}
        </View>
      </TouchableOpacity>
      {expanded && (
        <View style={styles.expandedContent}>
          {!isCoaching && (
            <View style={styles.tabContainer}>
              <TouchableOpacity style={[styles.tabButton, activeTab === 'details' && styles.tabActive]} onPress={() => setActiveTab('details')}>
                <Text style={[styles.tabText, activeTab === 'details' ? styles.tabTextActive : styles.tabTextInactive]}>Détails</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.tabButton, activeTab === 'reviews' && styles.tabActive]} onPress={() => setActiveTab('reviews')}>
                <Text style={[styles.tabText, activeTab === 'reviews' ? styles.tabTextActive : styles.tabTextInactive]}>Avis</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.tabContentArea}>
            {(activeTab === 'details' || isCoaching) && (
              <View>
                {!isCoaching && (
                  <View style={styles.coachManagementSection}>
                    <Text style={styles.sectionHeaderSmall}>Encadrement</Text>
                    <View style={styles.coachChipsContainer}>
                      {coachesList.map((cName, idx) => (
                        <View key={idx} style={styles.coachChip}>
                          <View style={styles.coachChipAvatar}><User size={10} color={theme.colors.background} /></View>
                          <Text style={styles.coachChipText}>{cName}</Text>
                        </View>
                      ))}
                      <TouchableOpacity style={styles.addCoachBtn} onPress={onManageCoaches}>
                        <Edit2 size={12} color={theme.colors.background} />
                        <Text style={styles.addCoachText}>{hasCoaches ? 'Modifier' : 'Assigner'}</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.divider} />
                  </View>
                )}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={styles.sectionHeaderSmall}>{isCoaching ? 'Participant' : `Élèves inscrits (${registeredCount}/${CAPACITY})`}</Text>
                  {!isCoaching && registeredCount > 0 && (
                    <TouchableOpacity onPress={handleSendNotification} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Bell size={12} color={theme.colors.info} />
                      <Text style={{ color: theme.colors.info, fontSize: 11, fontWeight: '700' }}>Notifier</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {isCoaching ? (
                  <View style={styles.studentRow}>
                    <Text style={styles.studentNameCompact}>{session.studentName}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: session.status === 'confirmed' ? theme.colors.primary : theme.colors.warning, fontSize: 12, fontWeight: '700' }}>
                        {session.status === 'confirmed' ? 'Validé' : 'En attente de réponse'}
                      </Text>
                    </View>
                  </View>
                ) : registeredCount === 0 ? (
                  <Text style={styles.emptyText}>Aucun élève présent.</Text>
                ) : (
                  sessionParticipants.map((att, idx) => {
                    const isLate = att.status === 'late';
                    return (
                      <View key={idx} style={styles.studentRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          {att.userPhoto ? (
                            <Image source={{ uri: att.userPhoto }} style={{ width: 24, height: 24, borderRadius: 12 }} />
                          ) : (
                            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }}>
                              <Text style={{ color: theme.colors.text, fontSize: 10 }}>{att.userName?.[0]}</Text>
                            </View>
                          )}
                          <View>
                            <Text style={styles.studentNameCompact}>{att.userName || 'Élève'}</Text>
                            {isLate && <Text style={{ fontSize: 10, color: theme.colors.warning, fontWeight: '700' }}>EN RETARD</Text>}
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <TouchableOpacity style={[styles.lateButton, isLate && { backgroundColor: theme.colors.warningTransparent }]} onPress={() => toggleLateStatus(att.id, att.status)}>
                            <Clock size={14} color={isLate ? theme.colors.warning : theme.colors.textLight} />
                          </TouchableOpacity>
                          {att.checkInTime && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={styles.checkInTimeText}>{att.checkInTime}</Text>
                              <CheckCircle size={15} color={theme.colors.primary} />
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}
            {activeTab === 'reviews' && !isCoaching && (
              <View>
                {loadingReviews ? (
                  <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 20 }} />
                ) : (
                  <>
                    {reviews.length === 0 ? (
                      <Text style={[styles.emptyText, { marginVertical: 20 }]}>Aucun avis pour cette séance.</Text>
                    ) : (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reviewsScroll}>
                        {reviews.map((rev) => (
                          <View key={rev.id} style={styles.reviewCard}>
                            <View style={styles.reviewHeader}>
                              {rev.userPhoto ? (
                                <Image source={{ uri: rev.userPhoto }} style={styles.reviewAvatar} />
                              ) : (
                                <View style={styles.reviewAvatarPlaceholder}>
                                  <Text style={styles.reviewAvatarLetter}>{rev.userName?.[0] || '?'}</Text>
                                </View>
                              )}
                              <View style={{ flex: 1 }}>
                                <Text style={styles.reviewName} numberOfLines={1}>{rev.userName}</Text>
                                <Text style={styles.reviewTime}>{getTimeAgo(rev.createdAt)}</Text>
                              </View>
                            </View>
                            <View style={styles.reviewStars}>
                              {Array.from({ length: rev.rating || 5 }).map((_, k) => (
                                <Star key={k} size={10} color={theme.colors.yellow} fill={theme.colors.yellow} />
                              ))}
                            </View>
                            <Text style={styles.reviewText} numberOfLines={3}>{rev.text}</Text>
                          </View>
                        ))}
                      </ScrollView>
                    )}
                  </>
                )}
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const BookingWidget = ({ booking }) => {
  const startTime = new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endTime = new Date(booking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View style={styles.bookingWrapper}>
      <View style={styles.bookingContainer}>
        <View style={styles.timeColumn}>
          <Text style={styles.startTime}>{startTime}</Text>
          <Text style={styles.endTime}>{endTime}</Text>
        </View>
        <View style={styles.courtBadge}>
          <Text style={styles.courtText}>T{booking.courtNumber}</Text>
        </View>
        <View style={styles.infoColumn}>
          <Text style={styles.activityTitle} numberOfLines={1}>{booking.userName}</Text>
          <Text style={styles.coachName}>Terrain réservé</Text>
        </View>
        <Trophy size={18} color={theme.colors.border} />
      </View>
    </View>
  );
};

// --- ECRAN PRINCIPAL DE LA SALLE ---
export default function GymDashboard() {
  const router = useRouter();
  
  const [coachModalVisible, setCoachModalVisible] = useState(false);
  const [selectedSessionForCoach, setSelectedSessionForCoach] = useState(null);
  const [scannerVisible, setScannerVisible] = useState(false);

  // Utilisation du Hook : l'écran est maintenant "bête" et se contente d'afficher
  const { 
    loading, gymData, todaySessions, todayBookings, affluenceForecast, attendances, activeMembersCount,
    pendingRequests, pendingOrders, unreadChats, favorites, gymOffers, gymMerchCatalog,
    revenueData, attendanceData, merchData, reviewsData, visibilityData, socialsData, todayName 
  } = useGymDashboard();

  const handleOpenCoachModal = (session) => { setSelectedSessionForCoach(session); setCoachModalVisible(true); };
  
  const handleSaveCoaches = async (selectedCoaches) => {
    try {
      await assignCoachesToSession(auth.currentUser.uid, gymData, selectedSessionForCoach, selectedCoaches);
      setCoachModalVisible(false); setSelectedSessionForCoach(null);
    } catch (e) { Alert.alert('Erreur', "Impossible d'assigner les coachs."); }
  };

  const handleProcessOrder = async (order, action) => {
    try { await processMerchTransaction(auth.currentUser.uid, order.id, order.itemId, order.size, order.quantity, action); }
    catch (e) { Alert.alert('Erreur', e.message); }
  };

  const getDashboardData = (type) => {
    switch (type) {
      case 'revenue': return revenueData;
      case 'attendance': return attendanceData;
      case 'merch': return merchData;
      case 'reviews': return reviewsData;
      case 'visibility': return visibilityData;
      case 'socials': return socialsData;
      default: return [];
    }
  };

  const showAffluence = gymData?.features?.hasMuscu || gymData?.disciplines?.includes('Musculation');
  const showBookings = gymData?.features?.hasCourts || ['raquette', 'collectif'].includes(gymData?.parentCategoryId);
  const showClasses = gymData?.offers?.length > 0 || todaySessions.length > 0;

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator color={theme.colors.primary} size="large" /></View>;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />

      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Tableau de bord</Text>
            <Text style={styles.bigDate}>{gymData?.gymName || 'Ma Salle'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={styles.iconCircle} onPress={() => setScannerVisible(true)}>
              <QrCode size={22} color={theme.colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconCircle} onPress={() => router.push('/calendar')}>
              <Calendar size={22} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ActionCarousel requests={pendingRequests} orders={pendingOrders} chats={unreadChats} onProcessOrder={handleProcessOrder} />

          {favorites.map((favTabKey) => (
            <FavoriteDashboardCard key={favTabKey} type={favTabKey} data={getDashboardData(favTabKey)} offers={gymOffers} merchCatalog={gymMerchCatalog} />
          ))}

          {showAffluence && <AffluenceWidget forecastData={affluenceForecast} openingHours={gymData?.openingHours} />}
          
          {showBookings && (
            <View style={{ marginBottom: 25 }}>
              <View style={styles.sectionHeaderRow}>
                <Trophy size={18} color={theme.colors.primary} />
                <Text style={styles.sectionTitle}>Réservations Terrains</Text>
              </View>
              {todayBookings.length > 0 ? (
                todayBookings.map((b, i) => <BookingWidget key={i} booking={b} />)
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTextMain}>Aucune réservation aujourd'hui.</Text>
                </View>
              )}
            </View>
          )}

          {showClasses && (
            <View style={{ marginBottom: 25 }}>
              <View style={styles.sectionHeaderRow}>
                <Users size={18} color={theme.colors.primary} />
                <Text style={styles.sectionTitle}>Cours & Coaching ({todayName})</Text>
              </View>
              {todaySessions.length > 0 ? (
                todaySessions.map((s, i) => (
                  <SessionWidget key={i} session={s} attendances={attendances} totalEnrolled={activeMembersCount[s.sourceOffer] || 0} onManageCoaches={() => handleOpenCoachModal(s)} />
                ))
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTextMain}>Aucun cours prévu ce {todayName}.</Text>
                </View>
              )}
            </View>
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>

      <CoachPickerModal visible={coachModalVisible} onClose={() => setCoachModalVisible(false)} coaches={gymData?.coaches || []} selectedCoaches={Array.isArray(selectedSessionForCoach?.coaches) ? selectedSessionForCoach.coaches : selectedSessionForCoach?.coach ? [selectedSessionForCoach.coach] : []} onSave={handleSaveCoaches} />
      <ScannerModal visible={scannerVisible} onClose={() => setScannerVisible(false)} gymData={gymData} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' },
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: theme.spacing.lg, paddingTop: 10, marginBottom: 25 },
  greeting: { color: theme.colors.primary, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  bigDate: { color: theme.colors.text, fontSize: 24, fontWeight: '800', marginTop: 2 },
  iconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  scrollContent: { paddingHorizontal: theme.spacing.lg },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.text },

  affluenceWrapper: { backgroundColor: theme.colors.card, borderRadius: theme.radii.xxl, padding: 20, marginBottom: 30, borderWidth: 1, borderColor: theme.colors.border },
  chartLabelsRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 5 },
  chartLabel: { textAlign: 'center', color: theme.colors.textDim, fontSize: 10, fontWeight: '600' },
  pointBadge: { position: 'absolute', backgroundColor: theme.colors.primary, borderRadius: theme.radii.sm, paddingHorizontal: 4, minWidth: 20, alignItems: 'center', justifyContent: 'center' },
  pointBadgeText: { color: theme.colors.background, fontSize: 10, fontWeight: '800' },

  carouselWrapper: { height: 220, marginBottom: 30, position: 'relative' },
  carouselWrapperCollapsed: { height: 95 },
  actionCard: { width: SCREEN_WIDTH - 48, backgroundColor: theme.colors.card, borderRadius: theme.radii.xxl, padding: 16, paddingBottom: 25, borderWidth: 1, borderColor: theme.colors.border, marginRight: 0 },
  actionCardCollapsed: { height: 85, justifyContent: 'center' },
  actionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  actionIconBg: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  actionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700', flex: 1 },
  actionBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginRight: 10 },
  actionBadgeText: { color: theme.colors.text, fontSize: 12, fontWeight: '800' },
  actionList: { flex: 1, justifyContent: 'center' },
  emptyActionText: { color: theme.colors.textLight, fontStyle: 'italic', fontSize: 13, textAlign: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  actionRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  actionAvatar: { width: 36, height: 36, borderRadius: 14 },
  actionRowName: { color: theme.colors.text, fontSize: 14, fontWeight: '700', maxWidth: 150 },
  actionRowSub: { color: theme.colors.textDim, fontSize: 12, maxWidth: 150, marginTop: 1 },
  paginationDots: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6, zIndex: 10 },
  paginationDotsFloating: { position: 'absolute', bottom: 22, width: '100%', justifyContent: 'center', left: 0 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.border },
  orderActions: { flexDirection: 'row', gap: 10 },
  miniBtn: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

  widgetWrapper: { marginBottom: 12 },
  widgetContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, borderRadius: theme.radii.xl, padding: 18, borderLeftWidth: 4 },
  widgetContainerExpanded: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  timeColumn: { marginRight: 20, minWidth: 50 },
  startTime: { fontSize: 18, fontWeight: '800', color: theme.colors.text },
  endTime: { fontSize: 12, color: theme.colors.textDim },
  infoColumn: { flex: 1 },
  activityTitle: { fontSize: 17, fontWeight: '700', color: theme.colors.text, marginBottom: 4 },
  coachName: { fontSize: 13, color: theme.colors.textDim },
  statusColumn: { alignItems: 'flex-end', justifyContent: 'space-between', height: 40 },
  badgePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  expandedContent: { backgroundColor: '#161618', padding: 15, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, borderTopWidth: 1, borderTopColor: theme.colors.border },
  studentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.02)' },
  studentNameCompact: { color: theme.colors.text, fontSize: 14 },
  checkInTimeText: { color: theme.colors.textDim, fontSize: 11, fontWeight: '600' },
  statusIndicatorRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  statusDotSmall: { width: 6, height: 6, borderRadius: 3 },
  statusTextSmall: { fontSize: 11, fontWeight: '700' },
  statusTag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, gap: 4 },
  statusTagText: { fontSize: 10, fontWeight: '800' },
  coachManagementSection: { marginBottom: 15 },
  sectionHeaderSmall: { color: theme.colors.textDim, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 },
  coachChipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  coachChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  coachChipAvatar: { width: 16, height: 16, borderRadius: 8, backgroundColor: theme.colors.text, justifyContent: 'center', alignItems: 'center' },
  coachChipText: { color: theme.colors.text, fontSize: 12, fontWeight: '600' },
  addCoachBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 6 },
  addCoachText: { color: theme.colors.background, fontSize: 12, fontWeight: '700' },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 10 },
  tabContainer: { flexDirection: 'row', backgroundColor: theme.colors.border, borderRadius: 12, padding: 4, marginBottom: 16 },
  tabButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: theme.colors.primary },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: theme.colors.background, fontWeight: '700' },
  tabTextInactive: { color: 'rgba(255,255,255,0.6)' },
  lateButton: { padding: 4, borderRadius: 6, marginRight: 8 },
  reviewsScroll: { gap: 10, paddingRight: 10 },
  reviewCard: { width: 220, backgroundColor: theme.colors.border, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: theme.colors.border, marginRight: 10 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  reviewAvatar: { width: 30, height: 30, borderRadius: 15 },
  reviewAvatarPlaceholder: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' },
  reviewAvatarLetter: { color: theme.colors.text, fontWeight: '700' },
  reviewName: { color: theme.colors.text, fontSize: 12, fontWeight: '700', width: 140 },
  reviewTime: { color: theme.colors.textLight, fontSize: 10 },
  reviewStars: { flexDirection: 'row', gap: 2, marginBottom: 4 },
  reviewText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, lineHeight: 16 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 215, 0, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4, alignSelf: 'flex-end', marginBottom: 4 },
  ratingText: { color: theme.colors.yellow, fontSize: 11, fontWeight: '800' },
  bookingWrapper: { marginBottom: 12 },
  bookingContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, borderRadius: 20, padding: 18, borderLeftWidth: 4, borderLeftColor: theme.colors.primary },
  courtBadge: { backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginRight: 15 },
  courtText: { color: theme.colors.primary, fontWeight: '800', fontSize: 14 },
  emptyCard: { padding: 30, backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 20, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: theme.colors.border },
  emptyTextMain: { color: theme.colors.textLight, fontSize: 14, fontWeight: '500' },
  emptyText: { color: theme.colors.textLight, fontStyle: 'italic', fontSize: 13, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.text },
  emptyTextModal: { color: theme.colors.textDim, textAlign: 'center', marginVertical: 20 },
  coachItem: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: theme.colors.border, borderRadius: 16, gap: 12, borderWidth: 1, borderColor: 'transparent' },
  coachItemSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryTransparent },
  coachItemAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.text, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  coachItemName: { color: theme.colors.text, fontWeight: '700', fontSize: 15 },
  coachItemSpec: { color: theme.colors.textDim, fontSize: 12 },
  uncheckedCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: theme.colors.border },
  saveCoachBtn: { marginTop: 15, backgroundColor: theme.colors.primary, padding: 16, borderRadius: 16, alignItems: 'center' },
  saveCoachBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },

  favContainerTransparent: { marginBottom: 20 },
  favHeaderSimple: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  favTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  favTitleSimple: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
  favBadgeSmall: { backgroundColor: 'rgba(255,214,10,0.15)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  favBadgeTextSmall: { color: theme.colors.yellow, fontSize: 9, fontWeight: '800' },
  favContentWrapper: { marginTop: 0 },

  scannerOverlay: { flex: 1, backgroundColor: theme.colors.background },
  scannerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 20, backgroundColor: '#121212', zIndex: 10 },
  scannerTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '800' },
  closeScannerBtn: { padding: 4 },
  cameraContainer: { flex: 1, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  targetBox: { width: 250, height: 250, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: 'transparent', borderRadius: 24 },
  instructionOverlay: { position: 'absolute', bottom: 100, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  scannerInstruction: { color: theme.colors.text, fontSize: 14, fontWeight: '600' },
  loadingScannerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', zIndex: 20 },
  loadingScannerText: { color: theme.colors.text, marginTop: 10, fontWeight: '700' },
  permissionContent: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  permissionText: { color: theme.colors.text, fontSize: 16, textAlign: 'center', marginBottom: 20, lineHeight: 24 },
  permissionBtn: { backgroundColor: theme.colors.primary, paddingVertical: 14, paddingHorizontal: 30, borderRadius: 16 },
  permissionBtnText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },
  scanSuccessContainer: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center', padding: 24 },
  successIconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 30, shadowColor: theme.colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 10 },
  scanResultImg: { width: 120, height: 120, borderRadius: 60, marginBottom: 20, borderWidth: 4, borderColor: theme.colors.card },
  scanResultPlaceholder: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 4, borderColor: theme.colors.card },
  scanResultLetter: { color: theme.colors.text, fontSize: 40, fontWeight: '900' },
  scanResultName: { color: theme.colors.text, fontSize: 28, fontWeight: '800', marginBottom: 5 },
  scanResultSub: { color: theme.colors.primary, fontSize: 16, fontWeight: '600' },
  scanCountBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.primaryTransparent, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 16, marginTop: 30, borderWidth: 1, borderColor: 'rgba(52, 199, 89, 0.3)' },
  scanCountText: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  rescanBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.text, paddingVertical: 16, paddingHorizontal: 30, borderRadius: 20, marginTop: 60 },
  rescanBtnText: { color: theme.colors.background, fontSize: 16, fontWeight: '800' },
});