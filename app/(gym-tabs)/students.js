/* ========================= app/(tabs)/students.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Users, Check, X, Search, UserPlus, Trash2, Mail, Phone, ChevronRight, XCircle, MapPin, 
  Calendar, MessageSquare, AlertCircle, FileCheck, Ticket, CreditCard, FileWarning, Clock, 
  PlusCircle, CalendarDays, ClipboardList, ChevronLeft, Hourglass, CheckCircle2, TrendingUp, BarChart3, LayoutGrid
} from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StatusBar, StyleSheet, Text, TouchableOpacity, View, FlatList, TextInput, Alert, 
  ActivityIndicator, Modal, ScrollView, Switch, Image, Dimensions, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { auth, db } from '../../src/config/firebase';
import { collection, query, onSnapshot, doc, getDoc, orderBy, limit, where } from 'firebase/firestore';

import { theme } from '../../src/theme/theme';
import { 
  updateDocumentStatus, updatePaymentStatus, acceptStudentRequest, 
  removeStudent, addCoachingSession, deleteCoachingSession 
} from '../../src/services/gymStudentsService';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 48;
const GRAPH_WIDTH = CARD_WIDTH - 40;
const GRAPH_HEIGHT = 120;

// --- CONSTANTES ---
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const TIME_MODES = [{ id: 'monthly', label: 'Mois' }, { id: 'yearly', label: 'Année' }];

const CALENDAR_FILTERS = [
  { id: 'all', name: 'Tout', icon: LayoutGrid, color: '#FFFFFF' },
  { id: 'presence', name: 'Présence', icon: CheckCircle2, color: theme.colors.primary },
  { id: 'late', name: 'Retard', icon: Clock, color: theme.colors.warning },
  { id: 'absent', name: 'Absence', icon: AlertCircle, color: theme.colors.danger },
];

// --- UTILS ---
const isCoachingOffer = (offer) => offer && typeof offer === 'object' && offer.duration !== undefined;

const getSvgPath = (points) => {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M 0,${points[0].y} L ${GRAPH_WIDTH},${points[0].y}`;
  const getControlPoint = (current, previous, next, reverse) => {
    const p = previous || current;
    const n = next || current;
    const smoothing = 0.2;
    const o = { x: n.x - p.x, y: n.y - p.y };
    const angle = Math.atan2(o.y, o.x) + (reverse ? Math.PI : 0);
    const length = Math.sqrt(Math.pow(o.x, 2) + Math.pow(o.y, 2)) * smoothing;
    return { x: current.x + Math.cos(angle) * length, y: current.y + Math.sin(angle) * length };
  };
  return points.reduce((acc, point, i, a) => {
    if (i === 0) return `M ${point.x},${point.y}`;
    const { x: cpsX, y: cpsY } = getControlPoint(a[i - 1], a[i - 2], point);
    const { x: cpeX, y: cpeY } = getControlPoint(point, a[i - 1], a[i + 1], true);
    return `${acc} C ${cpsX},${cpsY} ${cpeX},${cpeY} ${point.x},${point.y}`;
  }, '');
};

const getOfferDisplay = (offer) => {
  if (!offer || offer === 'Aucune') return { title: 'Accès Standard', sub: 'Aucune formule' };
  if (typeof offer === 'object') {
    const name = offer.name || 'Formule';
    if (offer.duration) return { title: name, sub: `Coaching • ${offer.duration} min` };
    return { title: name, sub: offer.prices?.month ? `${offer.prices.month}€/mois` : '' };
  }
  return { title: offer, sub: '' };
};

// --- COMPOSANTS PICKERS ---
const CustomDatePicker = ({ visible, onClose, onSelect, selectedValue }) => {
  const [viewDate, setViewDate] = useState(new Date());
  const changeMonth = (delta) => {
    const d = new Date(viewDate); d.setMonth(d.getMonth() + delta); setViewDate(d);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.pickerOverlay}>
        <View style={styles.pickerContent}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Choisir une date</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <View style={styles.calendarNav}>
            <TouchableOpacity onPress={() => changeMonth(-1)}><ChevronLeft size={20} color={theme.colors.text} /></TouchableOpacity>
            <Text style={styles.calendarMonthTitle}>{MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}</Text>
            <TouchableOpacity onPress={() => changeMonth(1)}><ChevronRight size={20} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <View style={styles.calendarGrid}>
            <View style={styles.weekDaysRow}>
              {WEEKDAYS.map((d) => <Text key={d} style={styles.calendarWeekDay}>{d}</Text>)}
            </View>
            <View style={styles.calendarBody}>
              {Array.from({ length: new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate() }, (_, i) => i + 1).map((d) => (
                <TouchableOpacity
                  key={d} style={styles.calendarDayCell}
                  onPress={() => { onSelect(`${d.toString().padStart(2, '0')}/${(viewDate.getMonth() + 1).toString().padStart(2, '0')}`); onClose(); }}
                >
                  <Text style={styles.calendarDayText}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const CustomTimePicker = ({ visible, onClose, onSelect }) => {
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.pickerOverlay}>
        <View style={[styles.pickerContent, { alignItems: 'center' }]}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Saisir l'heure</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <View style={styles.timeInputContainer}>
            <View style={styles.timeInputWrapper}>
              <Text style={styles.timeInputLabel}>HEURE</Text>
              <TextInput style={styles.timeBigInput} placeholder="10" placeholderTextColor="#555" keyboardType="number-pad" maxLength={2} value={hours} onChangeText={setHours} textAlign="center" autoFocus />
            </View>
            <Text style={styles.timeSeparator}>:</Text>
            <View style={styles.timeInputWrapper}>
              <Text style={styles.timeInputLabel}>MIN</Text>
              <TextInput style={styles.timeBigInput} placeholder="30" placeholderTextColor="#555" keyboardType="number-pad" maxLength={2} value={minutes} onChangeText={setMinutes} textAlign="center" />
            </View>
          </View>
          <TouchableOpacity style={styles.confirmTimeBtn} onPress={() => { onSelect(`${hours}:${minutes}`); onClose(); }}>
            <Text style={styles.confirmTimeText}>Valider</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// --- 🔥 PANEL STATS ---
const StudentStatsPanel = ({ student, gymId }) => {
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (!student?.userId || !gymId) return;
    const q = query(collection(db, 'gyms', gymId, 'attendances'), where('userId', '==', student.userId));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((doc) => {
        const d = doc.data(); let dateStr = new Date().toISOString();
        const t = d.timestamp || d.date;
        if (t?.toDate) dateStr = t.toDate().toISOString();
        else if (t instanceof Date) dateStr = t.toISOString();
        else if (typeof t === 'string') dateStr = t;
        return { id: doc.id, date: dateStr, status: d.status || 'present' };
      });
      setAttendances(data);
      setLoading(false);
    });
    return () => unsub();
  }, [student, gymId]);

  const navigateDate = (dir) => {
    const d = new Date(selectedDate);
    if (viewMode === 'monthly') d.setMonth(d.getMonth() + dir);
    else d.setFullYear(d.getFullYear() + dir);
    setSelectedDate(d);
  };
  const formatDate = () => selectedDate.toLocaleDateString('fr-FR', viewMode === 'monthly' ? { month: 'long', year: 'numeric' } : { year: 'numeric' });

  const slides = [
    { id: 'summary', title: 'Résumé', icon: 'stats-chart', color: theme.colors.text },
    { id: 'calendar_view', title: 'Calendrier', icon: 'calendar', color: theme.colors.yellow },
    { id: 'all_curves', title: 'Évolution', icon: 'pulse', color: theme.colors.info },
    { id: 'history', title: 'Historique', icon: 'list', color: theme.colors.text },
  ];

  const statsData = useMemo(() => {
    const stats = { periodCount: 0, totalCount: 0, lateness: 0, absence: 0, weeklyAvg: 0, dailyActivity: new Map(), maxDailyValue: 0 };
    const startPeriod = new Date(selectedDate); const endPeriod = new Date(selectedDate);
    if (viewMode === 'monthly') {
      startPeriod.setDate(1); startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setMonth(endPeriod.getMonth() + 1); endPeriod.setDate(0); endPeriod.setHours(23, 59, 59, 999);
    } else {
      startPeriod.setMonth(0, 1); startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setMonth(11, 31); endPeriod.setHours(23, 59, 59, 999);
    }
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      stats.dailyActivity.set(d.toDateString(), { total: 0, presence: 0, late: 0, absent: 0 });
    }
    attendances.forEach((e) => {
      const eDate = new Date(e.date); stats.totalCount++;
      if (eDate >= startPeriod && eDate <= endPeriod) {
        if (e.status === 'absent') stats.absence++;
        else { stats.periodCount++; if (e.status === 'late') stats.lateness++; }
      }
      const dateKey = eDate.toDateString();
      if (stats.dailyActivity.has(dateKey)) {
        const day = stats.dailyActivity.get(dateKey); day.total++;
        if (e.status === 'late') day.late++; else if (e.status === 'absent') day.absent++; else day.presence++;
        stats.dailyActivity.set(dateKey, day); stats.maxDailyValue = Math.max(stats.maxDailyValue, day.total);
      }
    });
    stats.weeklyAvg = viewMode === 'monthly' ? (stats.periodCount / 4).toFixed(1) : (stats.periodCount / 52).toFixed(1);
    return stats;
  }, [attendances, selectedDate, viewMode]);

  const groupedHistory = useMemo(() => {
    const groups = new Map();
    attendances.forEach((a) => {
      const dateKey = new Date(a.date).toDateString();
      if (!groups.has(dateKey)) groups.set(dateKey, { date: a.date, statuses: new Set([a.status]) });
      else groups.get(dateKey).statuses.add(a.status);
    });
    return Array.from(groups.values()).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [attendances]);

  const curvesData = useMemo(() => {
    const buckets = [];
    if (viewMode === 'monthly') {
      const daysInMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) buckets.push({ date: new Date(selectedDate.getFullYear(), selectedDate.getMonth(), i), count: 0, label: i % 5 === 0 || i === 1 ? i : '' });
    } else {
      for (let i = 0; i < 12; i++) buckets.push({ date: new Date(selectedDate.getFullYear(), i, 1), count: 0, label: MONTHS[i].slice(0, 1) });
    }
    const datasets = { presence: buckets.map((b) => ({ ...b, value: 0 })), absence: buckets.map((b) => ({ ...b, value: 0 })), lateness: buckets.map((b) => ({ ...b, value: 0 })) };
    attendances.forEach((e) => {
      const eDate = new Date(e.date);
      const idx = datasets.presence.findIndex((b) => viewMode === 'monthly' ? b.date.getDate() === eDate.getDate() && b.date.getMonth() === eDate.getMonth() : b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear());
      if (idx !== -1) {
        if (e.status === 'absent') datasets.absence[idx].value++;
        else { datasets.presence[idx].value++; if (e.status === 'late') datasets.lateness[idx].value++; }
      }
    });
    const allValues = [...datasets.presence.map((d) => d.value), ...datasets.absence.map((d) => d.value), ...datasets.lateness.map((d) => d.value)];
    const maxVal = Math.max(...allValues, 4);
    const toPoints = (ds) => ds.map((d, i) => ({ x: (i / (buckets.length - 1)) * GRAPH_WIDTH, y: GRAPH_HEIGHT - (d.value / maxVal) * (GRAPH_HEIGHT - 20) - 10, value: d.value, label: d.label }));
    return { presence: toPoints(datasets.presence), absence: toPoints(datasets.absence), lateness: toPoints(datasets.lateness), buckets: datasets.presence };
  }, [attendances, viewMode, selectedDate]);

  const onViewRef = useRef(({ viewableItems }) => { if (viewableItems.length > 0) setActiveIndex(viewableItems[0].index); });
  const scrollToIndex = (index) => flatListRef.current?.scrollToIndex({ index, animated: true });

  const renderItem = ({ item }) => {
    if (item.id === 'summary') {
      return (
        <View style={styles.carouselCard}>
          <View style={styles.dashSummaryContainer}>
            <View style={styles.kpiHeroContainer}>
              <View style={styles.kpiHeroItem}>
                <Text style={styles.kpiHeroLabel}>SÉANCES PÉRIODE</Text>
                <Text style={[styles.kpiHeroValue, { color: theme.colors.primary }]}>{statsData.periodCount}</Text>
              </View>
              <View style={styles.separatorVertical} />
              <View style={styles.kpiHeroItem}>
                <Text style={styles.kpiHeroLabel}>TOTAL GLOBAL</Text>
                <Text style={[styles.kpiHeroValue, { color: theme.colors.text }]}>{statsData.totalCount}</Text>
              </View>
            </View>
            <View style={styles.separatorHorizontal} />
            <View style={styles.gridStatsMini}>
              <View style={styles.statBoxMini}>
                <View style={styles.iconRowMini}><TrendingUp size={12} color={theme.colors.primary} /><Text style={styles.statLabelMini}>Moyenne</Text></View>
                <Text style={styles.statTextMini}>{statsData.weeklyAvg}</Text>
              </View>
              <View style={styles.statBoxMini}>
                <View style={styles.iconRowMini}><Clock size={12} color={theme.colors.warning} /><Text style={styles.statLabelMini}>Retards</Text></View>
                <Text style={styles.statTextMini}>{statsData.lateness}</Text>
              </View>
              <View style={styles.statBoxMini}>
                <View style={styles.iconRowMini}><CheckCircle2 size={12} color={theme.colors.primary} /><Text style={styles.statLabelMini}>Présents</Text></View>
                <Text style={styles.statTextMini}>{statsData.periodCount}</Text>
              </View>
              <View style={styles.statBoxMini}>
                <View style={styles.iconRowMini}><AlertCircle size={12} color={theme.colors.danger} /><Text style={styles.statLabelMini}>Absences</Text></View>
                <Text style={[styles.statTextMini, { color: theme.colors.danger }]}>{statsData.absence}</Text>
              </View>
            </View>
          </View>
        </View>
      );
    }
    if (item.id === 'calendar_view') {
      const activeFilterObj = CALENDAR_FILTERS.find((f) => f.id === activeFilter);
      const hexToRgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [255, 255, 255];
      };
      const [r, g, b] = hexToRgb(activeFilterObj.color);
      return (
        <View style={styles.carouselCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContent}>
            {CALENDAR_FILTERS.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.filterChip, activeFilter === cat.id ? { backgroundColor: cat.color, borderColor: cat.color } : { borderColor: theme.colors.border }]}
                onPress={() => setActiveFilter(cat.id)}
              >
                <cat.icon size={13} color={activeFilter === cat.id ? theme.colors.background : cat.color} />
                <Text style={[styles.filterText, { color: activeFilter === cat.id ? theme.colors.background : theme.colors.textDim }]}>{cat.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.heatmapContainer}>
            <Text style={[styles.heatmapTitle, { color: activeFilterObj.color }]}>Activité 30 Jours ({activeFilterObj.name})</Text>
            <View style={styles.heatmapGrid}>
              {Array.from(statsData.dailyActivity.keys()).slice(-30).map((d, i) => {
                const day = statsData.dailyActivity.get(d);
                let val = activeFilter === 'all' ? day.total : activeFilter === 'presence' ? day.presence : activeFilter === 'late' ? day.late : day.absent;
                const opacity = val > 0 ? 0.3 + (val / (statsData.maxDailyValue || 1)) * 0.7 : 0.1;
                return <View key={i} style={[styles.calCell, { backgroundColor: `rgba(${r}, ${g}, ${b}, ${opacity})` }]} />;
              })}
            </View>
          </View>
        </View>
      );
    }
    if (item.id === 'all_curves') {
      return (
        <View style={[styles.carouselCard, { alignItems: 'center' }]}>
          <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
            <Path d={getSvgPath(curvesData.presence)} stroke={theme.colors.primary} strokeWidth={3} fill="none" />
            <Path d={getSvgPath(curvesData.absence)} stroke={theme.colors.danger} strokeWidth={3} fill="none" />
            <Path d={getSvgPath(curvesData.lateness)} stroke={theme.colors.warning} strokeWidth={3} fill="none" />
          </Svg>
          <View style={styles.xAxisCurve}>
            {curvesData.buckets.map((b, i) => (
              <Text key={i} style={[styles.xAxisLabelCurve, { left: (i / (curvesData.buckets.length - 1)) * GRAPH_WIDTH - 10 }]}>{b.label}</Text>
            ))}
          </View>
          <View style={styles.curveLegend}>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: theme.colors.primary }]} /><Text style={styles.legendText}>Présence</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: theme.colors.warning }]} /><Text style={styles.legendText}>Retard</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: theme.colors.danger }]} /><Text style={styles.legendText}>Absence</Text></View>
          </View>
        </View>
      );
    }
    if (item.id === 'history') {
      return (
        <View style={styles.carouselCard}>
          <ScrollView style={{ height: 160 }} showsVerticalScrollIndicator={false}>
            {groupedHistory.length === 0 ? (
              <Text style={styles.emptyStatText}>Aucun passage.</Text>
            ) : (
              groupedHistory.slice(0, 10).map((a, index) => {
                const isLate = a.statuses.has('late');
                const isAbsent = a.statuses.has('absent');
                let statusLabel = 'PRESENT'; let statusColor = theme.colors.primary; let bgColor = theme.colors.primaryTransparent;
                if (isAbsent) { statusLabel = 'ABSENT'; statusColor = theme.colors.danger; bgColor = theme.colors.dangerTransparent; }
                else if (isLate) { statusLabel = 'LATE'; statusColor = theme.colors.warning; bgColor = theme.colors.warningTransparent; }
                return (
                  <View key={index} style={styles.historyRow}>
                    <Text style={styles.historyDate}>{new Date(a.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: bgColor }]}><Text style={{ color: statusColor, fontSize: 10, fontWeight: '800' }}>{statusLabel}</Text></View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      );
    }
  };

  if (loading) return <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />;

  return (
    <View style={{ gap: 15 }}>
      <View style={styles.timeControlRow}>
        <View style={styles.modeSwitch}>
          {TIME_MODES.map((m) => (
            <TouchableOpacity key={m.id} style={[styles.modeBtn, viewMode === m.id && styles.modeBtnActive]} onPress={() => setViewMode(m.id)}>
              <Text style={[styles.modeText, viewMode === m.id && styles.modeTextActive]}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.dateNav}>
          <TouchableOpacity onPress={() => navigateDate(-1)}><Ionicons name="chevron-back" size={18} color={theme.colors.text} /></TouchableOpacity>
          <Text style={styles.dateText}>{formatDate()}</Text>
          <TouchableOpacity onPress={() => navigateDate(1)}><Ionicons name="chevron-forward" size={18} color={theme.colors.text} /></TouchableOpacity>
        </View>
      </View>

      <View style={styles.carouselHeader}>
        <TouchableOpacity onPress={() => scrollToIndex((activeIndex - 1 + slides.length) % slides.length)}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={styles.titleWrapper}>
          <Ionicons name={slides[activeIndex].icon} size={16} color={slides[activeIndex].color} style={{ marginRight: 8 }} />
          <Text style={styles.carouselTitle}>{slides[activeIndex].title}</Text>
        </View>
        <TouchableOpacity onPress={() => scrollToIndex((activeIndex + 1) % slides.length)}>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <FlatList ref={flatListRef} data={slides} renderItem={renderItem} keyExtractor={(item) => item.id} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onViewableItemsChanged={onViewRef.current} viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }} />
      <View style={styles.paginationDots}>
        {slides.map((v, i) => <View key={v.id} style={[styles.dotIndicator, i === activeIndex && styles.dotActive]} />)}
      </View>
    </View>
  );
};

// --- GESTIONNAIRE COACHING ---
const CoachingSessionManager = ({ student, gymId }) => {
  const [sessions, setSessions] = useState([]);
  const [loadingAdd, setLoadingAdd] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  useEffect(() => {
    if (!student?.id || !gymId) return;
    const q = query(collection(db, 'gyms', gymId, 'members', student.id, 'coaching_sessions'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => setSessions(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
    return () => unsub();
  }, [gymId, student]);

  const handleAddSession = async () => {
    if (!selectedDate || !selectedTime) return Alert.alert('Incomplet', 'Veuillez choisir une date et une heure.');
    setLoadingAdd(true);
    try {
      await addCoachingSession(gymId, student, {
        date: selectedDate, time: selectedTime, duration: student.offer?.duration || 60,
        status: 'proposed', coachId: auth.currentUser.uid, studentName: `${student.userData?.firstName} ${student.userData?.lastName}`,
      });
      setSelectedDate(''); setSelectedTime('');
      Alert.alert('Succès', 'Proposition envoyée !');
    } catch (e) {
      Alert.alert('Erreur', "Impossible d'ajouter la séance.");
    } finally {
      setLoadingAdd(false);
    }
  };

  const handleDeleteSession = (sessionId) => {
    Alert.alert('Supprimer', 'Retirer cette séance ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
          try { await deleteCoachingSession(gymId, student.id, sessionId); } catch (e) { Alert.alert('Erreur', 'Impossible de supprimer.'); }
        }
      },
    ]);
  };

  return (
    <View style={styles.coachingContainer}>
      <View style={styles.coachingHeaderBox}>
        <Clock size={20} color={theme.colors.primary} />
        <View>
          <Text style={styles.coachingTitle}>Suivi Coaching Privé</Text>
          <Text style={styles.coachingSub}>Formule : {student.offer?.duration || 60} min / séance</Text>
        </View>
      </View>
      <View style={styles.addSessionBox}>
        <Text style={styles.addSessionLabel}>Nouvelle proposition</Text>
        <View style={styles.addSessionRow}>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowDatePicker(true)}>
            <CalendarDays size={16} color={theme.colors.textDim} />
            <Text style={[styles.pickerBtnText, selectedDate && styles.pickerBtnTextActive]}>{selectedDate || 'Date'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowTimePicker(true)}>
            <Clock size={16} color={theme.colors.textDim} />
            <Text style={[styles.pickerBtnText, selectedTime && styles.pickerBtnTextActive]}>{selectedTime || 'Heure'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.addSessionBtn, (!selectedDate || !selectedTime) && { opacity: 0.5 }]} onPress={handleAddSession} disabled={loadingAdd || !selectedDate || !selectedTime}>
            {loadingAdd ? <ActivityIndicator color={theme.colors.background} size="small" /> : <PlusCircle size={20} color={theme.colors.background} />}
          </TouchableOpacity>
        </View>
      </View>
      <CustomDatePicker visible={showDatePicker} onClose={() => setShowDatePicker(false)} onSelect={setSelectedDate} selectedValue={selectedDate} />
      <CustomTimePicker visible={showTimePicker} onClose={() => setShowTimePicker(false)} onSelect={setSelectedTime} />
      
      <Text style={styles.historyLabel}>HISTORIQUE ({sessions.length})</Text>
      <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
        {sessions.length === 0 ? (
          <Text style={styles.emptySessionText}>Aucune séance programmée.</Text>
        ) : (
          sessions.map((session, index) => {
            let StatusIcon = Hourglass; let statusColor = theme.colors.warning; let statusLabel = 'En attente';
            if (session.status === 'confirmed') { StatusIcon = CheckCircle2; statusColor = theme.colors.primary; statusLabel = 'Confirmé'; }
            else if (session.status === 'declined') { StatusIcon = XCircle; statusColor = theme.colors.danger; statusLabel = 'Refusé'; }
            return (
              <View key={index} style={styles.sessionCard}>
                <View style={styles.sessionDateBox}><CalendarDays size={16} color={theme.colors.primary} /><Text style={styles.sessionDateText}>{session.date}</Text></View>
                <View style={styles.sessionInfoBox}><Text style={styles.sessionTimeText}>{session.time}</Text><Text style={styles.sessionDurationText}>{session.duration} min</Text></View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}><StatusIcon size={12} color={statusColor} style={{ marginRight: 4 }} /><Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text></View>
                  <TouchableOpacity onPress={() => handleDeleteSession(session.id)} style={{ padding: 4 }}><Trash2 size={14} color={theme.colors.textLight} /></TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

// --- ITEM LISTE ---
const StudentItem = ({ item, activeTab, openChat, setSelectedStudent, setDetailModalVisible }) => {
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !item.userId || activeTab !== 'members') return;
    const chatId = `${user.uid}_${item.userId}`;
    const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(50));
    const unsubMsg = onSnapshot(q, (snapshot) => {
      setUnreadCount(snapshot.docs.filter((d) => d.data().senderId !== user.uid && d.data().read !== true).length);
    });
    return () => unsubMsg();
  }, [item.userId, activeTab]);

  const offerInfo = getOfferDisplay(item.offer);
  const isPaid = item.paymentCompleted === true;
  const isDocsOk = item.docsCompleted === true;

  return (
    <TouchableOpacity style={styles.card} onPress={() => { setSelectedStudent(item); setDetailModalVisible(true); }}>
      <View style={styles.cardHeader}>
        <View style={styles.avatarContainer}>
          {item.userData?.photoURL ? (
            <Image source={{ uri: item.userData.photoURL }} style={styles.avatarImg} />
          ) : (
            <LinearGradient colors={['#34C759', '#248A3D']} style={styles.avatarGradient}>
              <Text style={styles.avatarText}>{item.userData?.firstName?.[0]?.toUpperCase()}</Text>
            </LinearGradient>
          )}
          {!isPaid && activeTab === 'members' && <View style={styles.alertBadgePayment}><AlertCircle size={10} color={theme.colors.text} /></View>}
          {!isDocsOk && activeTab === 'members' && <View style={styles.alertBadgeDocs}><FileWarning size={10} color={theme.colors.background} /></View>}
        </View>
        <View style={styles.mainInfo}>
          <Text style={styles.name}>{item.userData?.firstName} {item.userData?.lastName}</Text>
          <View style={styles.subInfoRow}>
            <Ticket size={12} color={theme.colors.primary} />
            <Text style={styles.phoneText} numberOfLines={1}>{offerInfo.title}</Text>
          </View>
        </View>
        {activeTab === 'members' && (
          <TouchableOpacity style={styles.msgBtnCircle} onPress={() => openChat(item)}>
            <MessageSquare size={18} color={theme.colors.primary} />
            {unreadCount > 0 && <View style={styles.unreadBadge}><Text style={styles.unreadText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View>}
          </TouchableOpacity>
        )}
        <ChevronRight size={20} color={theme.colors.textLight} />
      </View>
    </TouchableOpacity>
  );
};

export default function GymStudentsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [activeTab, setActiveTab] = useState('members');
  const [members, setMembers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailTab, setDetailTab] = useState('infos');

  useEffect(() => { if (params.initialTab === 'requests') setActiveTab('requests'); }, [params.initialTab]);
  useEffect(() => { if (!detailModalVisible) setDetailTab('infos'); }, [detailModalVisible]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    const gymMembersRef = collection(db, 'gyms', user.uid, 'members');
    const unsubscribe = onSnapshot(gymMembersRef, async (snapshot) => {
      const promises = snapshot.docs.map(async (docSnap) => {
        const memberData = docSnap.data();
        const userDoc = await getDoc(doc(db, 'users', memberData.userId));
        const userData = userDoc.exists() ? userDoc.data() : { firstName: 'Utilisateur', lastName: 'Inconnu', email: 'N/A' };
        return { id: docSnap.id, ...memberData, userData };
      });
      const fullList = await Promise.all(promises);
      setMembers(fullList.filter((m) => m.status === 'active'));
      setRequests(fullList.filter((m) => m.status === 'pending'));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleToggleDocumentStatus = async (item) => {
    try {
      const newStatus = await updateDocumentStatus(auth.currentUser.uid, item);
      setSelectedStudent((prev) => ({ ...prev, docsCompleted: newStatus }));
    } catch (e) { Alert.alert('Erreur', 'Action impossible.'); }
  };

  const handleTogglePaymentStatus = async (item) => {
    try {
      const newStatus = await updatePaymentStatus(auth.currentUser.uid, item);
      setSelectedStudent((prev) => ({ ...prev, paymentCompleted: newStatus }));
    } catch (e) { Alert.alert('Erreur', 'Action impossible.'); }
  };

  const openChat = (student) => {
    setDetailModalVisible(false);
    router.push({
      pathname: `/chat/${auth.currentUser.uid}_${student.userId}`,
      params: { userName: `${student.userData?.firstName} ${student.userData?.lastName}` },
    });
  };

  const handleAccept = async (item) => {
    try {
      await acceptStudentRequest(auth.currentUser.uid, item);
      setDetailModalVisible(false);
    } catch (e) { Alert.alert('Erreur', 'Action impossible.'); }
  };

  const handleDecline = async (item) => {
    Alert.alert('Confirmer', 'Supprimer ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
          try {
            await removeStudent(auth.currentUser.uid, item);
            setDetailModalVisible(false);
          } catch (e) { Alert.alert('Erreur', 'Action impossible.'); }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Mes Élèves</Text>
            <Text style={styles.subtitle}>{activeTab === 'members' ? `${members.length} membres actifs` : `${requests.length} en attente`}</Text>
          </View>
          <TouchableOpacity style={styles.addBtn}><UserPlus size={22} color={theme.colors.background} /></TouchableOpacity>
        </View>
        <View style={styles.tabs}>
          <TouchableOpacity style={[styles.tab, activeTab === 'members' && styles.tabActive]} onPress={() => setActiveTab('members')}>
            <Text style={[styles.tabLabel, activeTab === 'members' && styles.tabLabelActive]}>Membres</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tab, activeTab === 'requests' && styles.tabActive]} onPress={() => setActiveTab('requests')}>
            <View style={styles.row}>
              <Text style={[styles.tabLabel, activeTab === 'requests' && styles.tabLabelActive]}>Demandes</Text>
              {requests.length > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{requests.length}</Text></View>}
            </View>
          </TouchableOpacity>
        </View>
        <View style={styles.searchBar}>
          <Search size={18} color={theme.colors.textLight} />
          <TextInput style={styles.searchInput} placeholder="Rechercher..." placeholderTextColor={theme.colors.textLight} value={search} onChangeText={setSearch} />
        </View>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 50 }} />
        ) : (
          <FlatList
            data={(activeTab === 'members' ? members : requests).filter((m) => `${m.userData?.firstName} ${m.userData?.lastName}`.toLowerCase().includes(search.toLowerCase()))}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <StudentItem item={item} activeTab={activeTab} openChat={openChat} setSelectedStudent={setSelectedStudent} setDetailModalVisible={setDetailModalVisible} />}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<View style={styles.emptyContainer}><Users size={48} color={theme.colors.border} /><Text style={styles.emptyText}>Aucun élève trouvé</Text></View>}
          />
        )}
        <Modal visible={detailModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetailModalVisible(false)}>
          <View style={styles.modalBg}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}><XCircle color={theme.colors.textLight} size={28} /></TouchableOpacity>
              <Text style={styles.modalHeaderText}>Profil Élève</Text>
              <TouchableOpacity onPress={() => openChat(selectedStudent)}><MessageSquare color={theme.colors.primary} size={24} /></TouchableOpacity>
            </View>
            {selectedStudent && (
              <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                <View style={styles.profileCard}>
                  <View style={styles.avatarLarge}>
                    {selectedStudent.userData?.photoURL ? (
                      <Image source={{ uri: selectedStudent.userData.photoURL }} style={styles.avatarImgLarge} />
                    ) : (
                      <Text style={styles.avatarTextLarge}>{selectedStudent.userData?.firstName?.[0]?.toUpperCase()}</Text>
                    )}
                  </View>
                  <View style={styles.profileInfoDetail}>
                    <Text style={styles.userNameLarge}>{selectedStudent.userData?.firstName} {selectedStudent.userData?.lastName}</Text>
                    <View style={styles.contactContainer}>
                      <View style={styles.contactItem}><Mail size={12} color={theme.colors.textDim} /><Text style={styles.contactText}>{selectedStudent.userData?.email}</Text></View>
                      <View style={styles.contactItem}><Phone size={12} color={theme.colors.textDim} /><Text style={styles.contactText}>{selectedStudent.userData?.phone || 'N/A'}</Text></View>
                    </View>
                    <View style={styles.metricsRow}>
                      <View style={styles.metricPill}><Text style={styles.metricText}>{selectedStudent.userData?.weight || '--'} kg</Text></View>
                      <View style={styles.metricPill}><Text style={styles.metricText}>{selectedStudent.userData?.height || '--'} cm</Text></View>
                      <View style={[styles.metricPill, { borderColor: theme.colors.primaryTransparent }]}><Text style={[styles.metricText, { color: theme.colors.primary }]}>{selectedStudent.userData?.gender || 'NC'}</Text></View>
                    </View>
                  </View>
                </View>

                {selectedStudent.status === 'active' && (
                  <View style={styles.detailTabsContainer}>
                    <TouchableOpacity style={[styles.detailTab, detailTab === 'infos' && styles.detailTabActive]} onPress={() => setDetailTab('infos')}>
                      <ClipboardList size={14} color={detailTab === 'infos' ? theme.colors.background : theme.colors.textDim} />
                      <Text style={[styles.detailTabText, detailTab === 'infos' && styles.detailTabTextActive]}>Infos</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.detailTab, detailTab === 'stats' && styles.detailTabActive]} onPress={() => setDetailTab('stats')}>
                      <BarChart3 size={14} color={detailTab === 'stats' ? theme.colors.background : theme.colors.textDim} />
                      <Text style={[styles.detailTabText, detailTab === 'stats' && styles.detailTabTextActive]}>Statistiques</Text>
                    </TouchableOpacity>
                    {isCoachingOffer(selectedStudent.offer) && (
                      <TouchableOpacity style={[styles.detailTab, detailTab === 'coaching' && styles.detailTabActive]} onPress={() => setDetailTab('coaching')}>
                        <Clock size={14} color={detailTab === 'coaching' ? theme.colors.background : theme.colors.textDim} />
                        <Text style={[styles.detailTabText, detailTab === 'coaching' && styles.detailTabTextActive]}>Coaching</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {detailTab === 'infos' ? (
                  <View style={styles.detailSection}>
                    <View style={styles.detailRow}>
                      <Ticket size={18} color={theme.colors.primary} />
                      <Text style={styles.detailLabel}>Formule : </Text>
                      <View style={{ flex: 1 }}><Text style={styles.detailValue} numberOfLines={1}>{getOfferDisplay(selectedStudent.offer).title}</Text></View>
                    </View>
                    {selectedStudent.status === 'active' && (
                      <>
                        <View style={[styles.detailRow, { justifyContent: 'space-between' }]}>
                          <View style={styles.row}>
                            <FileCheck size={18} color={selectedStudent.docsCompleted ? theme.colors.primary : theme.colors.yellow} />
                            <Text style={styles.detailLabel}>Documents : </Text>
                          </View>
                          <Switch value={selectedStudent.docsCompleted} onValueChange={() => handleToggleDocumentStatus(selectedStudent)} trackColor={{ false: theme.colors.card, true: theme.colors.primaryTransparent }} thumbColor={selectedStudent.docsCompleted ? theme.colors.primary : theme.colors.yellow} />
                        </View>
                        <View style={[styles.detailRow, { justifyContent: 'space-between' }]}>
                          <View style={styles.row}>
                            <CreditCard size={18} color={selectedStudent.paymentCompleted ? theme.colors.primary : theme.colors.danger} />
                            <Text style={styles.detailLabel}>Paiement : </Text>
                          </View>
                          <Switch value={selectedStudent.paymentCompleted} onValueChange={() => handleTogglePaymentStatus(selectedStudent)} trackColor={{ false: theme.colors.card, true: theme.colors.primaryTransparent }} thumbColor={selectedStudent.paymentCompleted ? theme.colors.primary : theme.colors.danger} />
                        </View>
                      </>
                    )}
                    <View style={styles.detailRow}><MapPin size={18} color={theme.colors.primary} /><Text style={styles.detailLabel}>Ville : </Text><Text style={styles.detailValue}>{selectedStudent.userData?.address || 'N/A'}</Text></View>
                    <View style={styles.detailRow}><Calendar size={18} color={theme.colors.primary} /><Text style={styles.detailLabel}>Âge : </Text><Text style={styles.detailValue}>{selectedStudent.userData?.age ? `${selectedStudent.userData.age} ans` : 'N/A'}</Text></View>
                  </View>
                ) : detailTab === 'stats' ? (
                  <View style={styles.detailSection}>
                    <StudentStatsPanel student={selectedStudent} gymId={auth.currentUser.uid} />
                  </View>
                ) : (
                  <View style={styles.detailSection}>
                    <CoachingSessionManager student={selectedStudent} gymId={auth.currentUser.uid} />
                  </View>
                )}

                <View style={styles.modalFooter}>
                  {selectedStudent.status === 'pending' ? (
                    <View style={styles.requestActions}>
                      <TouchableOpacity style={styles.btnDeclineLarge} onPress={() => handleDecline(selectedStudent)}>
                        <X size={20} color={theme.colors.danger} />
                        <Text style={styles.btnTextDecline}>Refuser</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.btnAcceptLarge} onPress={() => handleAccept(selectedStudent)}>
                        <Check size={20} color={theme.colors.background} />
                        <Text style={styles.btnTextAccept}>Accepter</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity style={styles.btnRemove} onPress={() => handleDecline(selectedStudent)}>
                      <Trash2 size={20} color={theme.colors.danger} />
                      <Text style={styles.btnTextDecline}>Retirer de la salle</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={{ height: 50 }} />
              </ScrollView>
            )}
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.lg },
  title: { fontSize: 34, fontWeight: '800', color: theme.colors.text },
  subtitle: { color: theme.colors.textDim, fontSize: 14, marginTop: 4 },
  addBtn: { width: 48, height: 48, borderRadius: theme.radii.lg, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  tabs: { flexDirection: 'row', paddingHorizontal: theme.spacing.lg, gap: 12, marginBottom: 20 },
  tab: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 14, backgroundColor: theme.colors.border },
  tabActive: { backgroundColor: theme.colors.primary },
  tabLabel: { color: theme.colors.textDim, fontWeight: '700' },
  tabLabelActive: { color: theme.colors.background },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: theme.colors.danger, paddingHorizontal: 6, borderRadius: 10, height: 18, justifyContent: 'center' },
  badgeText: { color: theme.colors.text, fontSize: 10, fontWeight: '900' },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, marginHorizontal: theme.spacing.lg, paddingHorizontal: 16, height: 52, borderRadius: 16, marginBottom: 20, borderWidth: 1, borderColor: theme.colors.border },
  searchInput: { flex: 1, color: theme.colors.text, marginLeft: 12, fontSize: 16 },
  list: { paddingHorizontal: theme.spacing.lg, paddingBottom: 40 },
  card: { backgroundColor: theme.colors.card, borderRadius: theme.radii.xl, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: theme.colors.border },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  avatarContainer: { marginRight: 16, position: 'relative' },
  avatarImg: { width: 50, height: 50, borderRadius: 18 },
  alertBadgePayment: { position: 'absolute', top: -4, right: -4, backgroundColor: theme.colors.danger, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.card, zIndex: 2 },
  alertBadgeDocs: { position: 'absolute', top: -4, left: -4, backgroundColor: theme.colors.yellow, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.card, zIndex: 2 },
  avatarGradient: { width: 50, height: 50, borderRadius: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: '#333' },
  avatarText: { color: theme.colors.text, fontSize: 20, fontWeight: '800' },
  mainInfo: { flex: 1 },
  name: { color: theme.colors.text, fontSize: 17, fontWeight: '700' },
  subInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  phoneText: { color: theme.colors.textDim, fontSize: 13 },
  msgBtnCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center', marginRight: 10, position: 'relative' },
  unreadBadge: { position: 'absolute', top: -2, right: -2, backgroundColor: theme.colors.danger, minWidth: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.card, zIndex: 20 },
  unreadText: { color: theme.colors.text, fontSize: 9, fontWeight: '800', paddingHorizontal: 2 },
  emptyContainer: { alignItems: 'center', marginTop: 60, gap: 16 },
  emptyText: { color: theme.colors.textLight, fontSize: 16, fontStyle: 'italic' },
  modalBg: { flex: 1, backgroundColor: theme.colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  modalHeaderText: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, margin: 20, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: theme.colors.border },
  avatarLarge: { width: 68, height: 68, borderRadius: 34, backgroundColor: theme.colors.primaryTransparent, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(52, 199, 89, 0.3)', overflow: 'hidden' },
  avatarImgLarge: { width: '100%', height: '100%' },
  avatarTextLarge: { color: theme.colors.primary, fontSize: 28, fontWeight: '800' },
  profileInfoDetail: { marginLeft: 18, flex: 1 },
  userNameLarge: { color: theme.colors.text, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  contactContainer: { marginBottom: 12 },
  contactItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  contactText: { color: theme.colors.textDim, fontSize: 13, fontWeight: '500' },
  metricsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: theme.colors.border },
  metricText: { color: theme.colors.textDim, fontWeight: '700', fontSize: 11 },
  detailSection: { marginHorizontal: 24, gap: 16 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border },
  detailLabel: { color: theme.colors.textDim, fontSize: 14, fontWeight: '600' },
  detailValue: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  modalFooter: { padding: 24, marginTop: 20 },
  requestActions: { flexDirection: 'row', gap: 12 },
  btnAcceptLarge: { flex: 1, height: 56, backgroundColor: theme.colors.primary, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  btnDeclineLarge: { flex: 1, height: 56, backgroundColor: theme.colors.dangerTransparent, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255, 69, 58, 0.2)' },
  btnTextAccept: { color: theme.colors.background, fontSize: 16, fontWeight: '800' },
  btnTextDecline: { color: theme.colors.danger, fontSize: 16, fontWeight: '700' },
  btnRemove: { height: 56, backgroundColor: theme.colors.dangerTransparent, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255, 69, 58, 0.2)' },
  detailTabsContainer: { flexDirection: 'row', marginHorizontal: 24, marginBottom: 20, backgroundColor: theme.colors.card, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: theme.colors.border },
  detailTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 10 },
  detailTabActive: { backgroundColor: theme.colors.primary },
  detailTabText: { color: theme.colors.textDim, fontWeight: '700', fontSize: 13 },
  detailTabTextActive: { color: theme.colors.background },
  coachingContainer: { gap: 20 },
  coachingHeaderBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.primaryTransparent, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(52, 199, 89, 0.2)' },
  coachingTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  coachingSub: { color: theme.colors.primary, fontSize: 12 },
  addSessionBox: { backgroundColor: theme.colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border },
  addSessionLabel: { color: theme.colors.text, fontSize: 14, fontWeight: '700', marginBottom: 12 },
  addSessionRow: { flexDirection: 'row', gap: 10 },
  pickerBtn: { flex: 1, height: 44, backgroundColor: theme.colors.border, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  pickerBtnText: { color: theme.colors.textLight, fontSize: 14, fontWeight: '600' },
  pickerBtnTextActive: { color: theme.colors.text, fontWeight: '700' },
  addSessionBtn: { width: 44, height: 44, borderRadius: 10, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  historyLabel: { color: theme.colors.textLight, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 5 },
  sessionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.card, padding: 12, borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: theme.colors.border },
  sessionDateBox: { width: 50, alignItems: 'center', gap: 4 },
  sessionDateText: { color: theme.colors.text, fontWeight: '700', fontSize: 13 },
  sessionInfoBox: { flex: 1, paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: theme.colors.border },
  sessionTimeText: { color: theme.colors.text, fontSize: 15, fontWeight: '600' },
  sessionDurationText: { color: theme.colors.textDim, fontSize: 12 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '800' },
  emptySessionText: { color: theme.colors.textLight, fontStyle: 'italic', textAlign: 'center', marginTop: 10 },
  pickerOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'center', alignItems: 'center' },
  pickerContent: { width: width * 0.85, backgroundColor: theme.colors.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: theme.colors.border },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  pickerTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  calendarNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  calendarMonthTitle: { color: theme.colors.primary, fontSize: 16, fontWeight: '800' },
  calendarGrid: { width: '100%' },
  weekDaysRow: { flexDirection: 'row', marginBottom: 10, justifyContent: 'space-between' },
  calendarWeekDay: { color: theme.colors.textDim, fontSize: 12, fontWeight: '700', width: (width * 0.85 - 40) / 7, textAlign: 'center' },
  calendarBody: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarDayCell: { width: '14.28%', height: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 5 },
  calendarDayText: { color: theme.colors.text, fontSize: 14, fontWeight: '600' },
  timeInputContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 15, marginVertical: 30 },
  timeInputWrapper: { alignItems: 'center', gap: 8 },
  timeInputLabel: { color: theme.colors.textDim, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  timeBigInput: { width: 80, height: 64, backgroundColor: theme.colors.border, borderRadius: 16, color: theme.colors.text, fontSize: 32, fontWeight: '800', textAlign: 'center', borderWidth: 1, borderColor: theme.colors.border },
  timeSeparator: { fontSize: 32, color: theme.colors.primary, fontWeight: '800', marginTop: 20 },
  confirmTimeBtn: { backgroundColor: theme.colors.primary, paddingVertical: 14, borderRadius: 14, alignItems: 'center', width: '100%', marginTop: 10 },
  confirmTimeText: { color: theme.colors.background, fontSize: 16, fontWeight: '800' },
  timeControlRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, marginHorizontal: 2 },
  modeSwitch: { flexDirection: 'row', backgroundColor: theme.colors.card, borderRadius: 10, padding: 3 },
  modeBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  modeBtnActive: { backgroundColor: '#333' },
  modeText: { color: '#666', fontSize: 12, fontWeight: '600' },
  modeTextActive: { color: theme.colors.text },
  dateNav: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.card, paddingHorizontal: 10, borderRadius: 10 },
  dateText: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
  carouselHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 10 },
  titleWrapper: { flexDirection: 'row', alignItems: 'center' },
  carouselTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  carouselCard: { width: CARD_WIDTH, backgroundColor: theme.colors.border, borderRadius: 20, padding: 16 },
  dashSummaryContainer: { gap: 12 },
  kpiHeroContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  kpiHeroItem: { flex: 1, alignItems: 'center' },
  kpiHeroLabel: { color: theme.colors.textDim, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  kpiHeroValue: { fontSize: 32, fontWeight: '900' },
  separatorVertical: { width: 1, height: 40, backgroundColor: theme.colors.border },
  separatorHorizontal: { height: 1, backgroundColor: theme.colors.border, marginVertical: 5 },
  gridStatsMini: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  statBoxMini: { width: '48%', backgroundColor: theme.colors.border, borderRadius: 12, padding: 12 },
  iconRowMini: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabelMini: { color: theme.colors.textDim, fontSize: 12 },
  statTextMini: { color: theme.colors.text, fontWeight: '700', fontSize: 16 },
  chipsScrollContent: { gap: 6, marginBottom: 15, paddingHorizontal: 2 },
  filterChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8, height: 32, borderRadius: 8, backgroundColor: 'transparent', borderWidth: 1, minWidth: 75 },
  filterText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
  heatmapContainer: { width: '100%', alignItems: 'center' },
  heatmapTitle: { fontSize: 12, marginBottom: 10, fontWeight: '600' },
  heatmapGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 220, gap: 4, justifyContent: 'center' },
  calCell: { width: 24, height: 24, borderRadius: 4 },
  xAxisCurve: { flexDirection: 'row', width: GRAPH_WIDTH, height: 20, marginTop: -10 },
  xAxisLabelCurve: { position: 'absolute', bottom: 0, fontSize: 10, width: 20, textAlign: 'center', color: theme.colors.textDim },
  curveLegend: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: theme.colors.textDim, fontSize: 11 },
  paginationDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.border },
  dotActive: { backgroundColor: theme.colors.text, width: 12 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  historyDate: { color: theme.colors.text, fontSize: 14, fontWeight: '500' },
  emptyStatText: { color: theme.colors.textLight, fontSize: 14, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },
});