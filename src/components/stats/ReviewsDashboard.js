/* ========================= src/components/stats/ReviewsDashboard.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { LayoutGrid, Building2, Calendar, Star, Users, Trophy } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Line, G } from 'react-native-svg';

const { width } = Dimensions.get('window');

// --- CONSTANTES DE TAILLE ---
const GAUGE_SIZE = width * 0.55;
const DONUT_SIZE = width * 0.45;
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;

const GAUGE_STROKE = 18;
const DONUT_STROKE = 40;

const CENTER_DONUT = DONUT_SIZE / 2;
const RADIUS_DONUT = (DONUT_SIZE - DONUT_STROKE) / 2;

// --- UTILS MATH (SVG) ---
const p2c = (cx, cy, r, angle) => {
  const a = ((angle - 90) * Math.PI) / 180.0;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};

const drawArc = (cx, cy, r, startAngle, endAngle) => {
  const start = p2c(cx, cy, r, endAngle);
  const end = p2c(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
};

// Spécifique Jauge (Angle départ différent pour demi-cercle)
const p2cGauge = (cx, cy, r, angle) => {
  const a = (angle * Math.PI) / 180.0;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};
const drawArcGauge = (cx, cy, r, startAngle, endAngle) => {
  const start = p2cGauge(cx, cy, r, startAngle);
  const end = p2cGauge(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
};

// --- UTILS COURBES (BEZIER) ---
const getControlPoint = (current, previous, next, reverse) => {
  const p = previous || current;
  const n = next || current;
  const smoothing = 0.2;
  const o = { x: n.x - p.x, y: n.y - p.y };
  const angle = Math.atan2(o.y, o.x) + (reverse ? Math.PI : 0);
  const length = Math.sqrt(Math.pow(o.x, 2) + Math.pow(o.y, 2)) * smoothing;
  return { x: current.x + Math.cos(angle) * length, y: current.y + Math.sin(angle) * length };
};
const createBezierCommand = (point, i, a) => {
  const { x: cpsX, y: cpsY } = getControlPoint(a[i - 1], a[i - 2], point);
  const { x: cpeX, y: cpeY } = getControlPoint(point, a[i - 1], a[i + 1], true);
  return `C ${cpsX},${cpsY} ${cpeX},${cpeY} ${point.x},${point.y}`;
};
const getSvgPath = (points) => {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M 0,${points[0].y} L ${GRAPH_WIDTH},${points[0].y}`;
  return points.reduce(
    (acc, point, i, a) =>
      i === 0 ? `M ${point.x},${point.y}` : `${acc} ${createBezierCommand(point, i, a)}`,
    ''
  );
};

const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '255, 255, 255';
};

export default function ReviewsDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [activeFilter, setActiveFilter] = useState('all');

  const views = useMemo(
    () => [
      { id: 'summary', name: 'Note Globale', icon: 'speedometer', color: '#FFFFFF' },
      { id: 'distribution', name: 'Répartition', icon: 'pie-chart', color: '#32ADE6' },
      { id: 'calendar_view', name: 'Calendrier', icon: 'calendar', color: '#FFD60A' },
      { id: 'all_curves', name: 'Évolution', icon: 'pulse', color: '#34C759' },
    ],
    []
  );

  const FILTERS = [
    { id: 'all', label: 'Tout', icon: LayoutGrid, color: '#FFFFFF' },
    { id: 'club', label: 'Club', icon: Building2, color: '#34C759' },
    { id: 'session', label: 'Séances', icon: Calendar, color: '#32ADE6' },
  ];

  const currentViewObj = views.find((v) => v.id === currentView) || views[0];
  const activeColor = currentViewObj.color || '#FFF';

  const nextView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) + 1) % views.length].id
    );
  const previousView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) - 1 + views.length) % views.length]
        .id
    );

  // --- DÉDUPLICATION DES DONNÉES ---
  const uniqueEntries = useMemo(() => {
    const allEntries = [];
    const seenIds = new Set();
    trackers.forEach((t) => {
      (t.entries || []).forEach((e) => {
        if (!seenIds.has(e.id)) {
          seenIds.add(e.id);
          allEntries.push(e);
        }
      });
    });
    return allEntries;
  }, [trackers]);

  // --- FILTRAGE ACTIF (Sert pour la Jauge ET les Courbes) ---
  const filteredEntries = useMemo(() => {
    let activeTrackers = trackers;
    if (activeFilter === 'club')
      activeTrackers = trackers.filter((t) => t.type === 'club' || t.type === 'coach');
    else if (activeFilter === 'session')
      activeTrackers = trackers.filter((t) => t.type === 'session' || t.type === 'offer');

    const filtered = [];
    const seen = new Set();
    activeTrackers.forEach((t) => {
      (t.entries || []).forEach((e) => {
        if (!seen.has(e.id)) {
          seen.add(e.id);
          filtered.push(e);
        }
      });
    });
    return filtered;
  }, [trackers, activeFilter]);

  // --- CALCUL DES STATS ---
  const data = useMemo(() => {
    // Stats Jauge
    const stats = {
      average: 0,
      count: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      dailyActivity: new Map(),
      maxDailyValue: 0,
    };
    let totalScore = 0;

    filteredEntries.forEach((e) => {
      const val = Number(e.value) || 0;
      if (val > 0) {
        totalScore += val;
        stats.count++;
        const rounded = Math.round(val);
        if (rounded >= 1 && rounded <= 5) stats.distribution[rounded.toString()] += 1;
      }
    });

    stats.average = stats.count > 0 ? (totalScore / stats.count).toFixed(1) : '0.0';

    // Stats Calendrier (Toujours sur TOUTES les données pour montrer l'activité globale)
    const today = new Date(selectedDate);
    today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      stats.dailyActivity.set(d.toDateString(), { total: 0 });
    }

    uniqueEntries.forEach((e) => {
      if (!e.date) return;
      const eDate = new Date(e.date);
      eDate.setHours(0, 0, 0, 0);
      const dateKey = eDate.toDateString();
      if (stats.dailyActivity.has(dateKey)) {
        const currentDay = stats.dailyActivity.get(dateKey);
        currentDay.total += 1;
        stats.dailyActivity.set(dateKey, currentDay);
        stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
      }
    });

    let label = 'En attente';
    let color = '#666';
    const avgNum = parseFloat(stats.average);
    if (stats.count > 0) {
      if (avgNum >= 4.5) {
        label = 'Excellent';
        color = '#32ADE6';
      } else if (avgNum >= 4.0) {
        label = 'Très Bien';
        color = '#34C759';
      } else if (avgNum >= 3.0) {
        label = 'Correct';
        color = '#FFD60A';
      } else {
        label = 'Critique';
        color = '#FF3B30';
      }
    }
    return { ...stats, label, color };
  }, [filteredEntries, uniqueEntries, selectedDate]);

  // --- COURBES DATA (Basé sur filteredEntries pour réagir aux chips) ---
  const curvesData = useMemo(() => {
    const date = new Date(selectedDate);
    let buckets = [];
    const locale = 'fr-FR';

    // GESTION TEMPORELLE CORRECTE
    if (viewMode === 'daily' || viewMode === 'day') {
      const start = new Date(date);
      start.setDate(date.getDate() - 3);
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
          isFocus: i === 3,
          count: 0,
          total: 0,
        });
      }
    } else if (viewMode === 'weekly' || viewMode === 'week') {
      const day = date.getDay() || 7;
      const startOfWeek = new Date(date);
      startOfWeek.setDate(date.getDate() - day + 1); // Lundi
      for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
          count: 0,
          total: 0,
        });
      }
    } else if (viewMode === 'monthly' || viewMode === 'month') {
      const year = date.getFullYear(),
        month = date.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(year, month, i);
        buckets.push({
          date: d,
          label: i === 1 || i === daysInMonth || i % 5 === 0 ? i.toString() : '',
          count: 0,
          total: 0,
        });
      }
    } else if (viewMode === 'yearly' || viewMode === 'year') {
      const year = date.getFullYear();
      for (let i = 0; i < 12; i++) {
        const d = new Date(year, i, 1);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { month: 'narrow' }),
          count: 0,
          total: 0,
        });
      }
    } else {
      const start = new Date(date);
      start.setDate(date.getDate() - 3);
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
          isFocus: i === 3,
          count: 0,
          total: 0,
        });
      }
    }

    // UTILISATION DE FILTERED_ENTRIES ICI
    filteredEntries.forEach((e) => {
      if (!e.date) return;
      const eDate = new Date(e.date);
      const val = Number(e.value) || 0;

      // Recherche du bucket (synchronisation robuste)
      const bucket = buckets.find((b) => {
        if (viewMode.includes('year'))
          return (
            b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear()
          );
        return b.date.toDateString() === eDate.toDateString();
      });

      if (bucket) {
        bucket.count++;
        bucket.total += val;
      }
    });

    const points = buckets.map((b, i) => {
      const avg = b.count > 0 ? b.total / b.count : 0;
      const x = (i / (buckets.length - 1)) * GRAPH_WIDTH;
      const y = GRAPH_HEIGHT - (avg / 5) * (GRAPH_HEIGHT - 20) - 10;
      return { x, y, value: avg, label: b.label, isFocus: b.isFocus };
    });
    return { points };
  }, [filteredEntries, selectedDate, viewMode]);

  // --- RENDERERS ---

  // RENDER JAUGE
  const renderGauge = () => {
    const radius = (GAUGE_SIZE - GAUGE_STROKE) / 2;
    const center = GAUGE_SIZE / 2;

    const score = parseFloat(data.average);
    const angle = 180 + (score / 5) * 180;
    const cursor = p2cGauge(center, center, radius, angle);

    const ticks = [0, 1, 2, 3, 4, 5].map((v) => {
      const a = 180 + (v / 5) * 180;
      return {
        start: p2cGauge(center, center, radius - 25, a),
        end: p2cGauge(center, center, radius - 12, a),
      };
    });

    return (
      <View style={styles.card}>
        <View style={styles.chartRow}>
          <View style={styles.gaugeWrapper}>
            <Svg width={GAUGE_SIZE} height={GAUGE_SIZE / 1.6}>
              <Defs>
                <LinearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#FF3B30" />
                  <Stop offset="40%" stopColor="#FFD60A" />
                  <Stop offset="70%" stopColor="#34C759" />
                  <Stop offset="100%" stopColor="#32ADE6" />
                </LinearGradient>
              </Defs>
              <Path
                d={drawArcGauge(center, center, radius, 180, 360)}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={GAUGE_STROKE}
                fill="none"
                strokeLinecap="round"
              />
              {ticks.map((t, i) => (
                <Line
                  key={i}
                  x1={t.start.x}
                  y1={t.start.y}
                  x2={t.end.x}
                  y2={t.end.y}
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}
              <Path
                d={drawArcGauge(center, center, radius, 180, angle)}
                stroke="url(#gaugeGrad)"
                strokeWidth={GAUGE_STROKE}
                fill="none"
                strokeLinecap="round"
              />
              <G x={cursor.x} y={cursor.y}>
                <Circle r="10" fill="rgba(255,255,255,0.2)" />
                <Circle r="6" fill="#FFF" />
              </G>
            </Svg>
            <View style={styles.scoreOverlay}>
              <Text style={[styles.scoreBig, { color: data.color }]}>{data.average}</Text>
              <View style={styles.scoreLabelContainer}>
                <Ionicons name="star" size={12} color={data.color} />
                <Text style={[styles.scoreLabel, { color: data.color }]}>{data.label}</Text>
              </View>
            </View>
          </View>
        </View>
        <View style={styles.separator} />
        <View style={styles.gridStats}>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Users size={14} color="#32ADE6" />
              <Text style={styles.statLabelMini}>Volume</Text>
            </View>
            <Text style={styles.statText}>{data.count} Avis</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Star size={14} color="#FFD700" fill="#FFD700" />
              <Text style={styles.statLabelMini}>5 Étoiles</Text>
            </View>
            <Text style={styles.statText}>{data.distribution['5']}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Trophy size={14} color="#FF9F0A" />
              <Text style={styles.statLabelMini}>Qualité</Text>
            </View>
            <Text style={styles.statText}>
              {data.average >= 4.5 ? 'Top' : data.average >= 3 ? 'Ok' : '-'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  // RENDER PIE CHART
  const renderDonut = () => {
    const total = data.count;
    if (total === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Aucun avis</Text>
        </View>
      );

    const distribution = [
      { label: '5 ★', val: data.distribution['5'], color: '#32ADE6' },
      { label: '4 ★', val: data.distribution['4'], color: '#34C759' },
      { label: '3 ★', val: data.distribution['3'], color: '#FFD60A' },
      { label: '1-2 ★', val: data.distribution['2'] + data.distribution['1'], color: '#FF3B30' },
    ].filter((d) => d.val > 0);

    let currentAngle = 0;

    return (
      <View style={styles.card}>
        <View style={styles.chartRow}>
          <View style={[styles.chartContainer, { width: DONUT_SIZE, height: DONUT_SIZE }]}>
            <Svg width={DONUT_SIZE} height={DONUT_SIZE}>
              <G rotation={0} origin={`${CENTER_DONUT}, ${CENTER_DONUT}`}>
                {distribution.map((item, i) => {
                  const pct = item.val / total;
                  const sweep = pct * 360;
                  if (sweep < 1) return null;

                  const path = drawArc(
                    CENTER_DONUT,
                    CENTER_DONUT,
                    RADIUS_DONUT,
                    currentAngle,
                    currentAngle + sweep - 2
                  );
                  currentAngle += sweep;

                  return (
                    <Path
                      key={i}
                      d={path}
                      stroke={item.color}
                      strokeWidth={DONUT_STROKE}
                      fill="none"
                      strokeLinecap="round"
                    />
                  );
                })}
              </G>
              {/* Inner Circle pour propreté */}
              <Circle
                cx={CENTER_DONUT}
                cy={CENTER_DONUT}
                r={RADIUS_DONUT - DONUT_STROKE / 2 - 5}
                fill="transparent"
              />
            </Svg>
            <View style={styles.donutCenter}>
              <Text style={styles.donutValue}>{total}</Text>
              <Text style={styles.donutLabel}>Avis</Text>
            </View>
          </View>
          <View style={styles.legend}>
            {distribution.map((d, i) => (
              <View key={i} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: d.color }]} />
                <Text style={styles.legendName}>{d.label}</Text>
                <Text style={styles.legendVal}>{d.val}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderCalendar = () => {
    const { dailyActivity, maxDailyValue } = data;
    const daysArray = Array.from(dailyActivity.keys()).sort((a, b) => new Date(a) - new Date(b));
    const [r, g, b] = [255, 214, 10];
    return (
      <View style={styles.card}>
        <View style={styles.calendarContainer}>
          <Text style={styles.chartTitle}>Fréquence des avis (30J)</Text>
          <View style={styles.grid}>
            {daysArray.slice(-30).map((dateKey, i) => {
              const dayData = dailyActivity.get(dateKey);
              const val = dayData ? dayData.total : 0;
              const opacity = val > 0 ? 0.3 + (val / (maxDailyValue || 1)) * 0.7 : 0.1;
              return (
                <View
                  key={i}
                  style={[styles.cell, { backgroundColor: `rgba(${r}, ${g}, ${b}, ${opacity})` }]}
                />
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  const renderCurves = () => {
    const { points } = curvesData;
    if (!points || points.length === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Pas de données</Text>
        </View>
      );

    // Détermination de la couleur de la courbe selon le filtre actif
    const activeFilterObj = FILTERS.find((f) => f.id === activeFilter);
    const curveColor = activeFilterObj ? activeFilterObj.color : '#34C759';

    return (
      <View style={styles.card}>
        <View style={styles.curveContainer}>
          <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
            <Path d={getSvgPath(points)} stroke={curveColor} strokeWidth={3} fill="none" />
            {points.map(
              (p, i) =>
                p.isFocus && (
                  <Circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={5}
                    fill={curveColor}
                    stroke="white"
                    strokeWidth={2}
                  />
                )
            )}
          </Svg>
          <View style={styles.xAxis}>
            {points.map((p, i) => (
              <Text
                key={i}
                style={[
                  styles.xAxisLabel,
                  {
                    left: p.x - 10,
                    color: p.isFocus ? '#FFF' : 'rgba(255,255,255,0.4)',
                    fontWeight: p.isFocus ? 'bold' : 'normal',
                  },
                ]}
              >
                {p.label}
              </Text>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderContent = () => {
    switch (currentView) {
      case 'summary':
        return renderGauge();
      case 'distribution':
        return renderDonut();
      case 'calendar_view':
        return renderCalendar();
      case 'all_curves':
        return renderCurves();
      default:
        return renderGauge();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={previousView} style={styles.navArrow}>
          <Ionicons name="chevron-back" size={20} color="white" />
        </TouchableOpacity>
        <View style={styles.titleWrapper}>
          <Ionicons
            name={currentViewObj.icon}
            size={16}
            color={activeColor}
            style={{ marginRight: 8 }}
          />
          <Text style={styles.title}>{currentViewObj.name}</Text>
        </View>
        <TouchableOpacity onPress={nextView} style={styles.navArrow}>
          <Ionicons name="chevron-forward" size={20} color="white" />
        </TouchableOpacity>
      </View>

      <View style={{ marginBottom: 15, height: 40, alignItems: 'center' }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 10 }}
        >
          {FILTERS.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeFilter === cat.id;
            const activeBg = isActive
              ? `rgba(${hexToRgb(cat.color)}, 0.15)`
              : 'rgba(255,255,255,0.05)';
            const borderColor = isActive ? cat.color : 'transparent';
            const textColor = isActive ? cat.color : 'rgba(255,255,255,0.6)';
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.chipButton,
                  { backgroundColor: activeBg, borderColor: borderColor, borderWidth: 1 },
                ]}
                onPress={() => setActiveFilter(cat.id)}
              >
                <Icon size={14} color={textColor} />
                <Text
                  style={[
                    styles.chipText,
                    { color: textColor, fontWeight: isActive ? '700' : '600' },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
      <View style={styles.content}>{renderContent()}</View>
      <View style={styles.dots}>
        {views.map((v) => (
          <View
            key={v.id}
            style={[styles.dotIndicator, v.id === currentViewObj.id && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  navArrow: { padding: 4 },
  titleWrapper: { flexDirection: 'row', alignItems: 'center' },
  title: { color: 'white', fontSize: 16, fontWeight: '700' },
  content: { minHeight: 150, justifyContent: 'center', alignItems: 'center' },
  card: { gap: 12, width: '100%', alignItems: 'center' },
  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  chipText: { fontSize: 12 },

  // GAUGE
  gaugeWrapper: { justifyContent: 'center', alignItems: 'center', height: GAUGE_SIZE / 1.6 },
  scoreOverlay: { position: 'absolute', bottom: 10, alignItems: 'center' },
  scoreBig: { fontSize: 42, fontWeight: '900', color: 'white', lineHeight: 46 },
  scoreLabelContainer: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  scoreLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },

  // DONUT
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    width: '100%',
  },
  chartContainer: { justifyContent: 'center', alignItems: 'center' },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutValue: { color: 'white', fontWeight: 'bold', fontSize: 24 },
  donutLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },

  gridStats: { flexDirection: 'row', gap: 12, width: '100%', justifyContent: 'space-between' },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabelMini: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '600' },
  statText: { color: 'white', fontWeight: '800', fontSize: 15 },
  separator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 5,
    width: '100%',
  },

  legend: { gap: 8, paddingLeft: 20 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { color: 'rgba(255,255,255,0.8)', fontSize: 12, width: 60 },
  legendVal: { color: 'white', fontWeight: 'bold', fontSize: 12 },

  calendarContainer: { width: '100%', alignItems: 'center' },
  chartTitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 220, gap: 4, justifyContent: 'center' },
  cell: { width: 24, height: 24, borderRadius: 4 },

  curveContainer: { width: '100%', alignItems: 'center' },
  xAxis: { flexDirection: 'row', width: GRAPH_WIDTH, marginTop: -10 },
  xAxisLabel: { position: 'absolute', width: 20, textAlign: 'center', fontSize: 10 },

  emptyChart: { padding: 20 },
  emptyText: { color: 'rgba(255,255,255,0.5)' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotActive: { backgroundColor: 'white', width: 12 },
});
