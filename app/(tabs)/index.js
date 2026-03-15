/* ========================= app/(tabs)/index.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  SafeAreaView, StatusBar, StyleSheet, Text, View, ScrollView,
  ActivityIndicator, TouchableOpacity, Image, Dimensions,
} from 'react-native';
import {
  Calendar as CalendarIcon, ShoppingBag, Trophy, AlertTriangle,
  BarChart2, Megaphone,
} from 'lucide-react-native';
import { db, auth } from '../../src/config/firebase';
import { doc, getDoc, collection, query, onSnapshot, orderBy, limit, where } from 'firebase/firestore';

// Assure-toi que ces composants existent ou supprime-les si nécessaire
import ProgressCardGradient from '../../src/components/ProgressCardGradient';
import { DailyWidgets } from '../../src/components/DailyWidgets';

import { theme } from '../../src/theme/theme';
import { useUserDashboard } from '../../src/hooks/useUserDashboard';

const { width } = Dimensions.get('window');

// --- SOUS-COMPOSANTS VISUELS SIMPLIFIÉS ---

const MiniScoreVisual = () => (
  <View style={[styles.miniVisualContainer, { backgroundColor: theme.colors.yellow + '15' }]}>
    <Trophy size={26} color={theme.colors.yellow} />
  </View>
);

const MiniEventVisual = () => (
  <View style={[styles.miniVisualContainer, { backgroundColor: theme.colors.info + '15' }]}>
    <CalendarIcon size={26} color={theme.colors.info} />
  </View>
);

const MiniAlertVisual = () => (
  <View style={[styles.miniVisualContainer, { backgroundColor: theme.colors.danger + '15' }]}>
    <AlertTriangle size={26} color={theme.colors.danger} />
  </View>
);

const MiniPollVisual = () => (
  <View style={[styles.miniVisualContainer, { backgroundColor: theme.colors.purple + '15' }]}>
    <BarChart2 size={26} color={theme.colors.purple} />
  </View>
);

const MiniStandardVisual = ({ item }) => {
  if (item.mediaUrl || (item.images && item.images[0])) {
    return <Image source={{ uri: item.mediaUrl || item.images[0] }} style={styles.miniNewsImage} resizeMode="cover" />;
  }
  return (
    <View style={[styles.miniVisualContainer, { backgroundColor: theme.colors.primary + '15' }]}>
      {item.type === 'merch' ? (
        <ShoppingBag size={26} color={theme.colors.primary} />
      ) : (
        <Megaphone size={26} color={theme.colors.primary} />
      )}
    </View>
  );
};

// --- WIDGET ACTUALITÉS ---
const GymNewsWidget = ({ myGyms, selectedGymId, onSelectGym }) => {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedGymId) return;
    setLoading(true);

    const qPosts = query(collection(db, 'gyms', selectedGymId, 'posts'), orderBy('createdAt', 'desc'), limit(5));
    const unsubPosts = onSnapshot(qPosts, async (snapPosts) => {
      const posts = snapPosts.docs.map((d) => ({ id: d.id, ...d.data(), type: 'post' }));

      const gymDoc = await getDoc(doc(db, 'gyms', selectedGymId));
      let merch = [];
      if (gymDoc.exists() && gymDoc.data().merch) {
        merch = gymDoc.data().merch.slice(-5).reverse().map((m) => ({ ...m, type: 'merch' }));
      }

      setItems([...posts, ...merch]);
      setLoading(false);
    });

    return () => unsubPosts();
  }, [selectedGymId]);

  const getBadgeInfo = (item) => {
    if (item.type === 'merch') return { text: 'SHOP', color: theme.colors.warning };
    switch (item.category) {
      case 'result': return { text: 'SCORE', color: theme.colors.yellow };
      case 'event': return { text: 'EVENT', color: theme.colors.info };
      case 'alert': return { text: 'ALERT', color: theme.colors.danger };
      case 'poll': return { text: 'VOTE', color: theme.colors.purple };
      default: return { text: 'NEWS', color: theme.colors.primary };
    }
  };

  const getTitle = (item) => {
    if (item.type === 'merch') return item.name;
    if (item.category === 'result') return 'Résultat Match';
    if (item.category === 'event') return item.eventTitle || 'Événement';
    if (item.category === 'alert') return item.title || 'Information';
    if (item.category === 'poll') return 'Sondage';
    return item.content || 'Annonce';
  };

  if (!myGyms || myGyms.length === 0) return null;

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Actualités Club</Text>
      <View style={styles.newsUnifiedCard}>
        <View style={styles.tabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
            {myGyms.map((gym) => (
              <TouchableOpacity
                key={gym.gymId}
                style={[styles.gymTabPill, selectedGymId === gym.gymId && styles.gymTabPillActive]}
                onPress={() => onSelectGym(gym.gymId)}
              >
                <Text style={[styles.gymTabPillText, selectedGymId === gym.gymId && styles.gymTabPillTextActive]}>{gym.gymName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 20 }} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.newsItemsScroll}>
            {items.length === 0 ? (
              <View style={styles.emptyStateNews}>
                <Text style={styles.emptyStateNewsText}>Rien de nouveau.</Text>
              </View>
            ) : (
              items.map((item, index) => {
                const badge = getBadgeInfo(item);
                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.miniNewsCard}
                    activeOpacity={0.8}
                    onPress={() => {
                      const targetTab = item.type === 'merch' ? 'merch' : 'feed';
                      router.push({ pathname: `/gym-details/${selectedGymId}`, params: { initialTab: targetTab } });
                    }}
                  >
                    <View style={styles.miniNewsImageWrapper}>
                      {item.type === 'post' && item.category === 'result' ? <MiniScoreVisual /> :
                       item.type === 'post' && item.category === 'event' ? <MiniEventVisual /> :
                       item.type === 'post' && item.category === 'alert' ? <MiniAlertVisual /> :
                       item.type === 'post' && item.category === 'poll' ? <MiniPollVisual /> :
                       <MiniStandardVisual item={item} />}
                      <View style={[styles.miniTypeBadge, { backgroundColor: badge.color }]}>
                        <Text style={[styles.miniTypeBadgeText, badge.text === 'SCORE' && { color: theme.colors.background }]}>{badge.text}</Text>
                      </View>
                    </View>
                    <View style={styles.miniNewsContent}>
                      <Text style={styles.miniNewsTitle} numberOfLines={1}>{getTitle(item)}</Text>
                      {item.type === 'merch' && <Text style={styles.miniNewsPrice}>{item.price}€</Text>}
                      {item.category === 'standard' && item.content && <Text style={styles.miniSubDetail} numberOfLines={1}>{item.content}</Text>}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}
      </View>
    </View>
  );
};

export default function UserDashboardScreen() {
  const router = useRouter();
  
  // Utilisation du Hook
  const { loading, userProfile, myGyms, allEvents } = useUserDashboard();
  
  // État local pour le widget d'actualités
  const [selectedNewsGymId, setSelectedNewsGymId] = useState(null);

  // État local pour les statistiques (Progression réelle)
  const [userStats, setUserStats] = useState({
    weeklyProgress: 0,
    regularity: 0,
    weeklyCount: 0,
    weeklyTarget: 3, // Objectif par défaut
    statsLoading: true
  });

  // Mise à jour de la salle sélectionnée
  useEffect(() => {
    if (myGyms.length > 0 && !selectedNewsGymId) {
      setSelectedNewsGymId(myGyms[0].gymId);
    }
  }, [myGyms]);

  // CALCUL DES VRAIES STATISTIQUES FIREBASE (EN TEMPS RÉEL)
  useEffect(() => {
    if (!auth.currentUser || !myGyms || myGyms.length === 0) {
      setUserStats(prev => ({ ...prev, statsLoading: false }));
      return;
    }

    const uid = auth.currentUser.uid;
    const target = userProfile?.weeklyGoal || 3; 

    // Début de semaine (Lundi)
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const startOfWeek = new Date(now.setDate(diff));
    startOfWeek.setHours(0, 0, 0, 0);

    // Début 30 derniers jours
    const startOf30Days = new Date();
    startOf30Days.setDate(startOf30Days.getDate() - 30);
    startOf30Days.setHours(0, 0, 0, 0);

    const gymStats = {};
    const unsubscribers = [];

    // On écoute les passages validés dans toutes les salles de l'utilisateur
    myGyms.forEach(gym => {
      const q = query(
        collection(db, 'gyms', gym.gymId, 'attendances'),
        where('userId', '==', uid)
      );

      const unsub = onSnapshot(q, (snap) => {
        let weekCount = 0;
        let monthCount = 0;

        snap.docs.forEach(docSnap => {
          const data = docSnap.data();
          if (data.status === 'present' || data.status === 'completed') {
            const date = new Date(data.date || data.timestamp);
            if (date >= startOfWeek) weekCount++;
            if (date >= startOf30Days) monthCount++;
          }
        });

        // Mise à jour locale pour cette salle
        gymStats[gym.gymId] = { weekCount, monthCount };

        // Re-calcul global
        let totalWeek = 0;
        let totalMonth = 0;
        Object.values(gymStats).forEach(stats => {
          totalWeek += stats.weekCount;
          totalMonth += stats.monthCount;
        });

        const weeklyProg = Math.min(totalWeek / target, 1);
        const monthlyTarget = target * 4;
        const regProg = Math.min(totalMonth / monthlyTarget, 1);

        setUserStats({
          weeklyProgress: weeklyProg,
          regularity: regProg,
          weeklyCount: totalWeek,
          weeklyTarget: target,
          statsLoading: false
        });
      }, (err) => {
        console.log('Erreur listener stats:', err);
      });

      unsubscribers.push(unsub);
    });

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [myGyms, userProfile]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.date}>AUJOURD'HUI</Text>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Salut <Text style={styles.userName}>{userProfile?.firstName || 'Sportif'}</Text>
              </Text>
            </View>
            <TouchableOpacity style={styles.calendarBtn} onPress={() => router.push('/calendar')}>
              <CalendarIcon size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Progression Semaine</Text>
            <View style={styles.progressGrid}>
              <ProgressCardGradient 
                title="Objectifs" 
                subtitle={userStats.statsLoading ? "Calcul..." : `${userStats.weeklyCount}/${userStats.weeklyTarget} séances`} 
                value={userStats.statsLoading ? 0 : userStats.weeklyProgress} 
                dark={true} 
              />
              <ProgressCardGradient 
                title="Régularité" 
                subtitle={
                  userStats.statsLoading ? "Calcul..." : 
                  userStats.regularity >= 0.8 ? "Top !" : 
                  userStats.regularity >= 0.5 ? "En bonne voie" : 
                  "À améliorer"
                } 
                value={userStats.statsLoading ? 0 : userStats.regularity} 
                dark={true} 
              />
            </View>
          </View>

          {myGyms.length > 0 && (
            <GymNewsWidget
              myGyms={myGyms}
              selectedGymId={selectedNewsGymId}
              onSelectGym={setSelectedNewsGymId}
            />
          )}

          <View style={styles.sectionContainer}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Planning du jour</Text>
              <Text style={styles.countText}>{allEvents.length} activités</Text>
            </View>

            {loading ? (
              <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
            ) : allEvents.length > 0 ? (
              <DailyWidgets events={allEvents} dark={true} />
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>Rien de prévu aujourd'hui. Repos ?</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: 20,
    paddingBottom: 20,
  },
  date: {
    color: theme.colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  headerTitle: { fontSize: 32, fontWeight: '800', color: theme.colors.text },
  userName: { color: theme.colors.primary },
  calendarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },

  sectionContainer: { paddingHorizontal: theme.spacing.lg, marginBottom: 24 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.text, marginBottom: 12 },

  progressGrid: { flexDirection: 'row', gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  countText: { color: theme.colors.textDim, fontSize: 14, fontWeight: '500' },
  emptyState: {
    padding: 40,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyText: { color: theme.colors.textLight, fontStyle: 'italic', textAlign: 'center' },

  newsUnifiedCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },

  tabsWrapper: { paddingHorizontal: 16, marginBottom: 4 },
  tabsScroll: { gap: 8, paddingRight: 16 },
  gymTabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: theme.colors.border,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  gymTabPillActive: { backgroundColor: theme.colors.primary + '25', borderColor: theme.colors.primary },
  gymTabPillText: { color: theme.colors.textDim, fontSize: 12, fontWeight: '600' },
  gymTabPillTextActive: { color: theme.colors.primary, fontWeight: '700' },

  newsItemsScroll: { paddingHorizontal: 16, gap: 12 },
  miniNewsCard: {
    width: 140,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  miniNewsImageWrapper: {
    height: 70,
    width: '100%',
    position: 'relative',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  miniVisualContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniNewsImage: { width: '100%', height: '100%' },
  miniTypeBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  miniTypeBadgeText: { color: '#FFF', fontSize: 7, fontWeight: '800' },
  miniNewsContent: { padding: 8, justifyContent: 'center' },
  miniNewsTitle: { color: theme.colors.text, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  miniDetailText: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '600' },
  miniSubDetail: { color: theme.colors.textDim, fontSize: 9, marginTop: 1 },
  miniNewsPrice: { color: theme.colors.primary, fontSize: 11, fontWeight: '800', marginTop: 2 },
  emptyStateNews: {
    width: width - 80,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
  },
  emptyStateNewsText: { color: theme.colors.textLight, fontStyle: 'italic', fontSize: 12 },
});