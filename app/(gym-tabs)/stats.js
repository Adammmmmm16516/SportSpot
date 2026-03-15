/* ========================= app/(gym-tabs)/stats.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import {
  ActivityIndicator, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
  TouchableOpacity, View, Alert, Modal, Switch, Dimensions
} from 'react-native';
import { BlurView } from 'expo-blur';

import { auth, db } from '../../src/config/firebase';
import { theme } from '../../src/theme/theme';
import { useGymDashboard } from '../../src/hooks/useGymDashboard';
import { generateGymStatsPDF } from '../../src/utils/pdfGenerator';

// IMPORTS DES VUES
import RevenueTrackerView from '../../src/components/stats/RevenueTrackerView';
import PerformanceTrackerView from '../../src/components/stats/PerformanceTrackerView';
import AttendanceTrackerView from '../../src/components/stats/AttendanceTrackerView';
import MerchTrackerView from '../../src/components/stats/MerchTrackerView';
import ReviewsTrackerView from '../../src/components/stats/ReviewsTrackerView';
import VisibilityTrackerView from '../../src/components/stats/VisibilityTrackerView';
import SocialsTrackerView from '../../src/components/stats/SocialsTrackerView';

const TABS = [
  { key: 'revenue', label: 'Revenus', icon: 'card-outline', color: theme.colors.primary },
  { key: 'performance', label: 'Sport', icon: 'barbell-outline', color: '#FF375F' },
  { key: 'attendance', label: 'Assiduité', icon: 'people-outline', color: theme.colors.info },
  { key: 'merch', label: 'Merch', icon: 'shirt-outline', color: theme.colors.purple },
  { key: 'reviews', label: 'Avis', icon: 'star-outline', color: theme.colors.yellow },
  { key: 'visibility', label: 'Visibilité', icon: 'eye-outline', color: '#5AC8FA' },
  { key: 'socials', label: 'Réseaux', icon: 'share-social-outline', color: theme.colors.warning },
];

const TIME_MODES = [
  { id: 'daily', label: 'Jour' },
  { id: 'weekly', label: 'Semaine' },
  { id: 'monthly', label: 'Mois' },
  { id: 'yearly', label: 'Année' },
];

export default function GymStatsScreen() {
  const [currentTab, setCurrentTab] = useState('revenue');
  const [viewMode, setViewMode] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(new Date());

  // REUTILISATION MAGIQUE DU HOOK POUR ÉVITER LES DOUBLE-REQUÊTES !
  const {
    loading, gymData, gymOffers, gymMerchCatalog, favorites,
    revenueData, attendanceData, merchData, reviewsData, visibilityData, socialsData
  } = useGymDashboard();

  // --- PDF STATE ---
  const [exporting, setExporting] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfSectionOptions, setPdfSectionOptions] = useState({
    summary: true, distribution: true, heatmap: true, curve: true, table: true,
  });
  const [pdfTabOptions, setPdfTabOptions] = useState({});

  const getTrackersForCurrentTab = () => {
    switch (currentTab) {
      case 'revenue': return revenueData;
      case 'attendance': return attendanceData;
      case 'merch': return merchData;
      case 'reviews': return reviewsData;
      case 'visibility': return visibilityData;
      case 'socials': return socialsData;
      case 'performance': return []; // À définir plus tard
      default: return [];
    }
  };

  const navigateDate = (dir) => {
    const d = new Date(selectedDate);
    if (viewMode === 'monthly') d.setMonth(d.getMonth() + dir);
    else if (viewMode === 'daily') d.setDate(d.getDate() + dir);
    else if (viewMode === 'weekly') d.setDate(d.getDate() + dir * 7);
    else if (viewMode === 'yearly') d.setFullYear(d.getFullYear() + dir);
    setSelectedDate(d);
  };

  const formatDateLabel = () => {
    const locale = 'fr-FR';
    if (viewMode === 'monthly') return selectedDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    if (viewMode === 'daily') return selectedDate.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    if (viewMode === 'weekly') {
      const start = new Date(selectedDate);
      const day = start.getDay() || 7;
      if (day !== 1) start.setHours(-24 * (day - 1));
      const end = new Date(start); end.setDate(end.getDate() + 6);
      return `${start.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`;
    }
    return selectedDate.getFullYear().toString();
  };

  const toggleFavorite = async () => {
    const user = auth.currentUser;
    if (!user) return;
    const isFav = favorites.includes(currentTab);
    try {
      if (isFav) await updateDoc(doc(db, 'gyms', user.uid), { favorites: arrayRemove(currentTab) });
      else {
        await updateDoc(doc(db, 'gyms', user.uid), { favorites: arrayUnion(currentTab) });
        Alert.alert('Favoris', "Ajouté à l'accueil.");
      }
    } catch (e) { console.error(e); }
  };

  const handleOpenPdfModal = () => {
    const initialTabs = {};
    TABS.forEach((t) => { initialTabs[t.key] = t.key === currentTab; });
    setPdfTabOptions(initialTabs);
    setShowPdfModal(true);
  };

  const executeExport = async () => {
    setExporting(true);
    const allDataMap = {
      revenue: revenueData, attendance: attendanceData, merch: merchData,
      reviews: reviewsData, visibility: visibilityData, socials: socialsData
    };
    await generateGymStatsPDF({
      gymProfile: { name: gymData?.gymName }, gymId: auth.currentUser.uid,
      dateLabel: formatDateLabel(), pdfSectionOptions, pdfTabOptions, TABS, allDataMap
    });
    setExporting(false);
    setShowPdfModal(false);
  };

  const renderContent = () => {
    const props = {
      trackers: getTrackersForCurrentTab(),
      viewMode, selectedDate, gymOffers,
      onAddTracker: () => {}, onDeleteTracker: () => {}, onUpdateTracker: () => {}, onAddEntry: () => {},
    };
    switch (currentTab) {
      case 'revenue': return <RevenueTrackerView {...props} />;
      case 'merch': return <MerchTrackerView {...props} merchCatalog={gymMerchCatalog} />;
      case 'reviews': return <ReviewsTrackerView {...props} />;
      case 'visibility': return <VisibilityTrackerView {...props} />;
      case 'socials': return <SocialsTrackerView {...props} />;
      case 'attendance': return <AttendanceTrackerView {...props} />;
      case 'performance': return <PerformanceTrackerView {...props} />;
      default: return <ActivityIndicator color={theme.colors.primary} />;
    }
  };

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={theme.colors.primary} /></View>;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Analytics</Text>
            <Text style={styles.headerSubtitle}>SportSpot Pro</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={styles.settingsBtn} onPress={handleOpenPdfModal} disabled={exporting}>
              {exporting ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="cloud-download-outline" size={22} color="#FFF" />}
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingsBtn} onPress={toggleFavorite}>
              <Ionicons name={favorites.includes(currentTab) ? 'star' : 'star-outline'} size={22} color={theme.colors.yellow} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.tabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContent}>
            {TABS.map((tab) => (
              <TouchableOpacity 
                key={tab.key} 
                style={[
                  styles.tabPill, 
                  currentTab === tab.key && { backgroundColor: `${tab.color}20`, borderColor: `${tab.color}50` }
                ]} 
                onPress={() => setCurrentTab(tab.key)}
              >
                <Ionicons 
                  name={tab.icon} 
                  size={16} 
                  color={currentTab === tab.key ? tab.color : theme.colors.textDim} 
                  style={{ marginRight: 6 }} 
                />
                <Text style={[styles.tabText, currentTab === tab.key && { color: tab.color, fontWeight: '800' }]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.timeControlContainer}>
          <View style={styles.modeSelector}>
            {TIME_MODES.map((mode) => (
              <TouchableOpacity key={mode.id} style={[styles.modeButton, viewMode === mode.id && styles.modeButtonActive]} onPress={() => setViewMode(mode.id)}>
                <Text style={[styles.modeText, viewMode === mode.id && styles.modeTextActive]}>{mode.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.dateNavigator}>
            <TouchableOpacity onPress={() => navigateDate(-1)} style={styles.arrowButton}><Ionicons name="chevron-back" size={20} color="white" /></TouchableOpacity>
            <Text style={styles.dateText}>{formatDateLabel()}</Text>
            <TouchableOpacity onPress={() => navigateDate(1)} style={styles.arrowButton}><Ionicons name="chevron-forward" size={20} color="white" /></TouchableOpacity>
          </View>
        </View>
        <View style={{ flex: 1 }}>{renderContent()}</View>
      </SafeAreaView>

      {/* PDF CONFIGURATION MODAL */}
      <Modal visible={showPdfModal} transparent animationType="slide" onRequestClose={() => setShowPdfModal(false)}>
        <View style={styles.modalOverlay}>
          <BlurView intensity={40} style={StyleSheet.absoluteFill} tint="dark" />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rapport PDF</Text>
              <TouchableOpacity onPress={() => setShowPdfModal(false)}><Ionicons name="close-circle" size={28} color={theme.colors.textLight} /></TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.modalSectionTitle}>1. Vues à inclure</Text>
              <View style={styles.tabsGrid}>
                {TABS.map((tab) => (
                  <TouchableOpacity key={tab.key} style={[styles.tabToggle, pdfTabOptions[tab.key] && { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: tab.color }]} onPress={() => setPdfTabOptions((prev) => ({ ...prev, [tab.key]: !prev[tab.key] }))}>
                    <Ionicons name={tab.icon} size={20} color={pdfTabOptions[tab.key] ? tab.color : '#666'} />
                    <Text style={[styles.tabToggleText, pdfTabOptions[tab.key] ? { color: theme.colors.text, fontWeight: '700' } : { color: '#666' }]}>{tab.label}</Text>
                    {pdfTabOptions[tab.key] && <View style={[styles.activeDot, { backgroundColor: tab.color }]} />}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.modalSectionTitle}>2. Contenu visuel</Text>
              <View style={styles.optionsList}>
                {[{key:'summary', label:'Résumé KPI', icon:'stats-chart'}, {key:'distribution', label:'Graphique (Donut)', icon:'pie-chart'}, {key:'heatmap', label:'Activité (Heatmap)', icon:'calendar'}, {key:'curve', label:'Courbe d\'évolution', icon:'pulse'}, {key:'table', label:'Tableau détaillé', icon:'list'}].map((opt) => (
                  <View key={opt.key} style={styles.optionRow}>
                    <View style={styles.optionInfo}>
                      <View style={styles.optionIcon}><Ionicons name={opt.icon} size={18} color={theme.colors.text} /></View>
                      <Text style={styles.optionLabel}>{opt.label}</Text>
                    </View>
                    <Switch trackColor={{ false: theme.colors.border, true: theme.colors.primary }} thumbColor={theme.colors.text} onValueChange={() => setPdfSectionOptions((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))} value={pdfSectionOptions[opt.key]} />
                  </View>
                ))}
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.generateBtn} onPress={executeExport}>
              <Text style={styles.generateBtnText}>Générer le PDF</Text>
              <Ionicons name="document-text-outline" size={20} color={theme.colors.background} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  loadingContainer: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: theme.spacing.lg, paddingTop: 10, marginBottom: 20 },
  headerTitle: { fontSize: 32, fontWeight: '900', color: theme.colors.text, letterSpacing: -1 },
  headerSubtitle: { color: theme.colors.textDim, fontSize: 13, fontWeight: '600', marginTop: -2 },
  settingsBtn: { width: 44, height: 44, borderRadius: theme.radii.sm, backgroundColor: 'rgba(255,255,255,0.06)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border },
  tabsWrapper: { height: 44, marginBottom: 20 },
  tabsContent: { paddingHorizontal: theme.spacing.lg, gap: 10 },
  tabPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: theme.radii.xl, backgroundColor: theme.colors.card, borderWidth: 1, borderColor: theme.colors.border },
  tabText: { color: theme.colors.textDim, fontWeight: '600', fontSize: 13 },
  timeControlContainer: { paddingHorizontal: theme.spacing.lg, marginBottom: 15 },
  modeSelector: { flexDirection: 'row', backgroundColor: '#111', borderRadius: theme.radii.sm, padding: 3, marginBottom: 12, borderWidth: 1, borderColor: theme.colors.card },
  modeButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  modeButtonActive: { backgroundColor: '#222' },
  modeText: { color: theme.colors.textDim, fontSize: 12, fontWeight: '600' },
  modeTextActive: { color: theme.colors.text, fontWeight: '700' },
  dateNavigator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.card, borderRadius: theme.radii.sm, padding: 5, borderWidth: 1, borderColor: theme.colors.border },
  arrowButton: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)' },
  dateText: { color: theme.colors.text, fontSize: 15, fontWeight: '700', textTransform: 'capitalize' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.card, borderTopLeftRadius: theme.radii.xxl, borderTopRightRadius: theme.radii.xxl, paddingHorizontal: 20, paddingBottom: 40, paddingTop: 20, height: '75%', shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: theme.colors.text, fontSize: 22, fontWeight: '800' },
  modalBody: { flex: 1 },
  modalSectionTitle: { color: theme.colors.textDim, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginBottom: 12, marginTop: 10 },
  tabsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  tabToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: theme.radii.sm, backgroundColor: theme.colors.border, borderWidth: 1, borderColor: 'transparent', width: '48%' },
  tabToggleText: { fontSize: 13, fontWeight: '600' },
  activeDot: { width: 6, height: 6, borderRadius: 3, marginLeft: 'auto' },
  optionsList: { marginBottom: 20, gap: 10 },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: theme.colors.border, borderRadius: theme.radii.lg },
  optionInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  optionLabel: { color: theme.colors.text, fontSize: 15, fontWeight: '600' },
  generateBtn: { backgroundColor: theme.colors.text, borderRadius: theme.radii.lg, height: 56, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 10 },
  generateBtnText: { color: theme.colors.background, fontSize: 16, fontWeight: '800' },
});