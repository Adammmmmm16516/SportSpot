/* ========================= src/components/MapTab.js ========================= */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  G,
  Image as SvgImage,
} from 'react-native-svg';
import {
  Trophy,
  BarChart2,
  Users,
  Map as MapIcon,
  Crown,
  ChevronUp,
  X,
  ZoomIn,
} from 'lucide-react-native';
import { auth, db } from '../config/firebase';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';

const { width, height } = Dimensions.get('window');

// --- HELPER FETCH USER ---
const fetchUserProfile = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const data = userDoc.data();
      return {
        name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Membre',
        photo: data.photoURL || null,
      };
    }
  } catch (e) {
    console.log('Erreur user map', e);
  }
  return { name: 'Membre', photo: null };
};

export default function MapTab({ gymId }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fullScreenVisible, setFullScreenVisible] = useState(false);
  const [stats, setStats] = useState({ userLevel: 1, avgLevel: 1, totalMembers: 0, rank: 0 });

  const scrollViewRef = useRef(null);
  const fullScreenScrollRef = useRef(null);

  // CONFIGURATION CARTE
  const PATH_HEIGHT = 1400;
  const LEVEL_COUNT = 10;
  const PREVIEW_HEIGHT = 280; // Hauteur de l'aperçu compact

  // --- LOGIQUE COURBE ---
  const getLevelPos = (levelIndex) => {
    const step = PATH_HEIGHT / (LEVEL_COUNT + 1);
    const y = PATH_HEIGHT - levelIndex * step;
    const xOffset = 90;
    const x = width / 2 + Math.sin(levelIndex * 1.8) * xOffset;
    return { x, y };
  };

  const generatePath = () => {
    let path = '';
    for (let i = 0; i <= LEVEL_COUNT; i++) {
      const pos = getLevelPos(i);
      if (i === 0) path += `M ${pos.x} ${pos.y}`;
      else {
        const prev = getLevelPos(i - 1);
        const cY = (prev.y + pos.y) / 2;
        path += ` C ${prev.x} ${cY}, ${pos.x} ${cY}, ${pos.x} ${pos.y}`;
      }
    }
    return path;
  };

  // --- CHARGEMENT DATA ---
  useEffect(() => {
    const q = query(collection(db, 'gyms', gymId, 'members'), where('status', '==', 'active'));
    const unsub = onSnapshot(q, async (snapshot) => {
      const list = await Promise.all(
        snapshot.docs.map(async (d) => {
          const m = d.data();
          const uProfile = await fetchUserProfile(m.userId);

          // Simuler le niveau basé sur l'ancienneté (mock)
          const joinedDate = m.joinedAt ? new Date(m.joinedAt) : new Date();
          const months = (new Date() - joinedDate) / (1000 * 60 * 60 * 24 * 30);
          let level = Math.min(Math.floor(months) + 1, LEVEL_COUNT);

          return { id: d.id, ...m, ...uProfile, level };
        })
      );

      const myId = auth.currentUser?.uid;
      const me = list.find((m) => m.userId === myId);
      const myLevel = me ? me.level : 1;
      const totalLevels = list.reduce((acc, curr) => acc + curr.level, 0);
      const avg = list.length > 0 ? (totalLevels / list.length).toFixed(1) : '1.0';
      const sortedByLevel = [...list].sort((a, b) => b.level - a.level);
      const myRank = sortedByLevel.findIndex((m) => m.userId === myId) + 1;

      setStats({
        userLevel: myLevel,
        avgLevel: avg,
        totalMembers: list.length,
        rank: myRank > 0 ? myRank : '-',
      });

      setMembers(list);
      setLoading(false);

      // Auto-scroll preview
      setTimeout(() => scrollToLevel(scrollViewRef, myLevel, PREVIEW_HEIGHT), 500);
    });
    return () => unsub();
  }, [gymId]);

  // Scroll automatique vers le niveau
  const scrollToLevel = (ref, lvl, viewHeight) => {
    if (ref.current) {
      const pos = getLevelPos(lvl);
      let scrollY = pos.y - viewHeight / 2;
      if (scrollY < 0) scrollY = 0;
      if (scrollY > PATH_HEIGHT - viewHeight) scrollY = PATH_HEIGHT - viewHeight;
      ref.current.scrollTo({ y: scrollY, animated: true });
    }
  };

  // Quand on ouvre le plein écran, on scroll aussi
  useEffect(() => {
    if (fullScreenVisible) {
      setTimeout(() => scrollToLevel(fullScreenScrollRef, stats.userLevel, height), 200);
    }
  }, [fullScreenVisible]);

  // --- COMPOSANT DE RENDU DE LA CARTE (SVG) ---
  const MapContent = ({ isFullScreen }) => (
    <View style={{ height: PATH_HEIGHT + 150, width: width }}>
      {isFullScreen && <LinearGradient colors={['#111', '#000']} style={StyleSheet.absoluteFill} />}

      {/* Grille décorative */}
      {isFullScreen && (
        <View style={styles.gridBackground}>
          {Array.from({ length: 25 }).map((_, i) => (
            <View key={i} style={[styles.gridLine, { top: i * 80 }]} />
          ))}
        </View>
      )}

      <Svg width={width} height={PATH_HEIGHT + 100}>
        <Defs>
          <SvgGradient id="pathGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#34C759" stopOpacity="0.4" />
            <Stop offset="1" stopColor="#34C759" stopOpacity="0" />
          </SvgGradient>
        </Defs>

        {/* Chemin Glow */}
        <Path
          d={generatePath()}
          stroke="rgba(52, 199, 89, 0.15)"
          strokeWidth="18"
          fill="none"
          strokeLinecap="round"
        />
        {/* Chemin Principal */}
        <Path
          d={generatePath()}
          stroke="#34C759"
          strokeWidth="4"
          strokeDasharray="10, 8"
          fill="none"
        />

        {/* Noeuds */}
        {Array.from({ length: LEVEL_COUNT }).map((_, i) => {
          const lvl = i + 1;
          const pos = getLevelPos(lvl);
          const isMe = stats.userLevel === lvl;
          const isPassed = stats.userLevel > lvl;

          return (
            <G key={i} x={pos.x} y={pos.y}>
              <Circle
                r={isMe ? 30 : 14}
                fill={isFullScreen ? '#111' : '#1C1C1E'}
                stroke={isMe ? '#FFD700' : isPassed ? '#34C759' : '#444'}
                strokeWidth={isMe ? 3 : 2}
              />
              {isMe && (
                <Circle
                  r={38}
                  stroke="#FFD700"
                  strokeWidth={1}
                  strokeOpacity={0.4}
                  strokeDasharray="4,4"
                />
              )}
              {!isMe && <Circle r={4} fill={isPassed ? '#34C759' : '#444'} />}
            </G>
          );
        })}
      </Svg>

      {/* Overlay Avatars (HTML Views on top of SVG) */}
      {Array.from({ length: LEVEL_COUNT }).map((_, i) => {
        const lvl = i + 1;
        const pos = getLevelPos(lvl);
        const levelMembers = members.filter((m) => m.level === lvl);
        const isMe = stats.userLevel === lvl;

        if (levelMembers.length === 0 && !isMe) return null;

        return (
          <View key={i} style={[styles.nodeOverlay, { left: pos.x - 75, top: pos.y - 45 }]}>
            <View style={[styles.levelLabelPill, isMe && styles.levelLabelPillActive]}>
              {isMe && <Crown size={10} color="#000" style={{ marginRight: 4 }} />}
              <Text style={[styles.levelLabelText, isMe && { color: '#000' }]}>Niv. {lvl}</Text>
            </View>

            <View style={styles.nodeAvatarsRow}>
              {levelMembers.slice(0, 3).map((m, idx) => (
                <View
                  key={m.userId}
                  style={[
                    styles.mapAvatarContainer,
                    { zIndex: 10 - idx, marginLeft: idx === 0 ? 0 : -12 },
                  ]}
                >
                  {m.photo ? (
                    <Image
                      source={{ uri: m.photo }}
                      style={[
                        styles.mapAvatarImg,
                        m.userId === auth.currentUser?.uid && styles.mapAvatarMe,
                      ]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.mapAvatarPlaceholder,
                        m.userId === auth.currentUser?.uid && styles.mapAvatarMe,
                      ]}
                    >
                      <Text style={styles.mapAvatarText}>{m.name[0]}</Text>
                    </View>
                  )}
                </View>
              ))}
              {levelMembers.length > 3 && (
                <View style={[styles.moreMembersBadge, { marginLeft: -10, zIndex: 0 }]}>
                  <Text style={styles.moreMembersText}>+{levelMembers.length - 3}</Text>
                </View>
              )}
            </View>
          </View>
        );
      })}

      <View
        style={{ position: 'absolute', top: PATH_HEIGHT + 40, width: '100%', alignItems: 'center' }}
      >
        <Text style={styles.startFlag}>DÉPART</Text>
      </View>
    </View>
  );

  if (loading) return <ActivityIndicator color="#34C759" style={{ marginTop: 50 }} />;

  return (
    <View style={styles.container}>
      {/* --- DASHBOARD STATS (Optimisé pour éviter chevauchement) --- */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Trophy size={18} color="#FFD700" style={{ marginBottom: 4 }} />
          <Text style={styles.statLabel}>Mon Niv.</Text>
          <Text style={[styles.statValue, { color: '#FFD700' }]}>{stats.userLevel}</Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statItem}>
          <BarChart2 size={18} color="#34C759" style={{ marginBottom: 4 }} />
          <Text style={styles.statLabel}>Moyenne</Text>
          <Text style={styles.statValue}>{stats.avgLevel}</Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statItem}>
          <Users size={18} color="#007AFF" style={{ marginBottom: 4 }} />
          <Text style={styles.statLabel}>Rang</Text>
          <Text style={styles.statValue}>#{stats.rank}</Text>
        </View>
      </View>

      {/* --- APERÇU CARTE (Petit zoom) --- */}
      <View style={styles.previewContainer}>
        <View style={styles.previewHeaderOverlay}>
          <Text style={styles.previewTitle}>Ma progression</Text>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          scrollEnabled={false} // On bloque le scroll en preview
          showsVerticalScrollIndicator={false}
        >
          <MapContent isFullScreen={false} />
        </ScrollView>

        {/* Dégradé et Bouton Ouvrir */}
        <LinearGradient colors={['transparent', '#1C1C1E']} style={styles.previewGradient}>
          <TouchableOpacity style={styles.openFullBtn} onPress={() => setFullScreenVisible(true)}>
            <ZoomIn size={20} color="#000" />
            <Text style={styles.openFullBtnText}>Ouvrir la carte complète</Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>

      {/* --- MODAL PLEIN ÉCRAN --- */}
      <Modal
        visible={fullScreenVisible}
        animationType="slide"
        onRequestClose={() => setFullScreenVisible(false)}
      >
        <View style={styles.fullScreenContainer}>
          <StatusBar barStyle="light-content" />

          {/* Header Modal */}
          <SafeAreaView style={styles.fullScreenSafe}>
            <View style={styles.fullScreenHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <MapIcon size={24} color="#34C759" />
                <Text style={styles.fullScreenTitle}>Carte du club</Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setFullScreenVisible(false)}>
                <X size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
          </SafeAreaView>

          {/* Carte Scrollable */}
          <ScrollView
            ref={fullScreenScrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 50 }}
            showsVerticalScrollIndicator={false}
          >
            <MapContent isFullScreen={true} />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  // STATS DASHBOARD
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'space-between',
  },
  statItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignSelf: 'center',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statValue: { color: '#FFF', fontSize: 18, fontWeight: '800' },

  // PREVIEW
  previewContainer: {
    height: 300,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    position: 'relative',
  },
  previewHeaderOverlay: {
    position: 'absolute',
    top: 15,
    left: 15,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  previewTitle: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  previewGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 20,
  },

  openFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#34C759',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  openFullBtnText: { color: '#000', fontWeight: '700', fontSize: 14 },

  // MAP ELEMENTS
  nodeOverlay: {
    position: 'absolute',
    width: 150,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelLabelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28, 28, 30, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  levelLabelPillActive: { backgroundColor: '#FFD700', borderColor: '#FFD700' },
  levelLabelText: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '700' },
  nodeAvatarsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    height: 40,
  },
  mapAvatarContainer: { position: 'relative' },
  mapAvatarImg: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: '#1C1C1E' },
  mapAvatarPlaceholder: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  mapAvatarMe: { width: 46, height: 46, borderRadius: 23, borderColor: '#FFD700', borderWidth: 2 },
  mapAvatarText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  moreMembersBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2C2C2E',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  moreMembersText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  startFlag: { color: 'rgba(255,255,255,0.2)', fontSize: 20, fontWeight: '900', letterSpacing: 4 },
  gridBackground: { position: 'absolute', width: '100%', height: '100%' },
  gridLine: {
    position: 'absolute',
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },

  // FULL SCREEN MODAL
  fullScreenContainer: { flex: 1, backgroundColor: '#000' },
  fullScreenSafe: { backgroundColor: '#111', zIndex: 50 },
  fullScreenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  fullScreenTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
