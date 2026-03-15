/* ========================= src/components/stats/VisibilityDashboard.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Path, Defs, LinearGradient, Stop, Line } from 'react-native-svg';
import {
  LayoutGrid,
  Users,
  UserPlus,
  UserMinus,
  Eye,
  Timer,
  MousePointer2,
  Percent,
} from 'lucide-react-native';

const { width } = Dimensions.get('window');
const CHART_SIZE = width * 0.45;
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;
const STROKE_WIDTH = 40;
const CENTER = CHART_SIZE / 2;
const RADIUS = (CHART_SIZE - STROKE_WIDTH) / 2;

// --- UTILS MATH ---
const p2c = (cx, cy, r, angle) => {
  const a = (angle * Math.PI) / 180.0;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};

const drawArc = (cx, cy, r, startAngle, endAngle) => {
  const start = p2c(cx, cy, r, startAngle);
  const end = p2c(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
};

// --- UTILS COURBES ---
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

export default function VisibilityDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [activeFilter, setActiveFilter] = useState('all');

  const views = useMemo(
    () => [
      { id: 'summary', name: "Vue d'ensemble", icon: 'stats-chart', color: '#FFFFFF' },
      { id: 'distribution', name: 'Intérêts (Clics)', icon: 'pie-chart', color: '#AF52DE' },
      { id: 'calendar_view', name: 'Activité', icon: 'calendar', color: '#FFD60A' },
      { id: 'all_curves', name: 'Évolution', icon: 'pulse', color: '#32ADE6' },
    ],
    []
  );

  const VISIBILITY_TYPES = useMemo(
    () => [
      { id: 'all', name: 'Tout', icon: LayoutGrid, color: '#FFFFFF' },
      { id: 'traffic', name: 'Vues', icon: Eye, color: '#32ADE6' },
      { id: 'acquisition', name: 'Inscrits', icon: UserPlus, color: '#34C759' },
      { id: 'engagement', name: 'Clics', icon: MousePointer2, color: '#AF52DE' },
    ],
    []
  );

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

  // --- DATA CALCULATIONS ---
  const data = useMemo(() => {
    const stats = {
      traffic: { total: 0 },
      acquisition: { total: 0 },
      churn: { total: 0 },
      time: { total: 0, count: 0 },
      engagement: { total: 0, items: {} },
      conversionRate: 0,
      dailyActivity: new Map(),
      maxDailyValue: 0,
    };

    const tabNameMap = {
      offres: 'Offres',
      planning: 'Planning',
      horaires: 'Horaires',
      avis: 'Avis',
      team: 'Équipe',
      photos: 'Photos',
      infos: 'Infos',
    };
    const colors = [
      '#AF52DE',
      '#BF5AF2',
      '#D989FF',
      '#32ADE6',
      '#5AC8FA',
      '#64D2FF',
      '#FF9F0A',
      '#FFD60A',
    ];

    const today = new Date(selectedDate);
    today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      // Important: initialiser 'types' pour le filtrage
      stats.dailyActivity.set(d.toDateString(), { total: 0, types: {} });
    }

    trackers.forEach((t) => {
      const val = Number(t.currentValue) || 0;
      let type = t.type;

      if (type === 'traffic') stats.traffic.total += val;
      if (type === 'acquisition') stats.acquisition.total += val;
      if (type === 'churn') stats.churn.total += val;
      if (type === 'time') stats.time.total = val;

      if (type === 'engagement' && t.entries) {
        stats.engagement.total = t.entries.length;
        t.entries.forEach((e) => {
          const catId = e.category || 'unknown';
          const catName = tabNameMap[catId] || catId;
          if (!stats.engagement.items[catName]) {
            stats.engagement.items[catName] = {
              val: 0,
              name: catName,
              color: colors[Object.keys(stats.engagement.items).length % colors.length],
            };
          }
          stats.engagement.items[catName].val += 1;
        });
      }

      // Historique pour Calendrier
      if (t.entries && type !== 'time') {
        t.entries.forEach((e) => {
          const eDate = new Date(e.date);
          eDate.setHours(0, 0, 0, 0);
          const dateKey = eDate.toDateString();
          if (stats.dailyActivity.has(dateKey)) {
            const currentDay = stats.dailyActivity.get(dateKey);
            currentDay.total += 1;
            // Enregistre le compte par type spécifique
            currentDay.types[type] = (currentDay.types[type] || 0) + 1;

            stats.dailyActivity.set(dateKey, currentDay);
            stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
          }
        });
      }
    });

    if (stats.traffic.total > 0) {
      stats.conversionRate = ((stats.acquisition.total / stats.traffic.total) * 100).toFixed(1);
    }

    return stats;
  }, [trackers, selectedDate]);

  // --- COURBES DATA ---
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

    const datasets = {
      traffic: buckets.map((b) => ({ ...b })),
      acquisition: buckets.map((b) => ({ ...b })),
      engagement: buckets.map((b) => ({ ...b })), // Ajout engagement
    };

    trackers.forEach((t) => {
      let targetSet = null;
      if (t.type === 'traffic') targetSet = datasets.traffic;
      else if (t.type === 'acquisition') targetSet = datasets.acquisition;
      else if (t.type === 'engagement') targetSet = datasets.engagement;

      if (!targetSet) return;

      t.entries?.forEach((e) => {
        if (!e.date) return;
        const eDate = new Date(e.date);

        // Recherche du bucket
        const bucket = targetSet.find((b) => {
          if (viewMode.includes('year'))
            return (
              b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear()
            );
          return b.date.toDateString() === eDate.toDateString();
        });

        if (bucket) {
          bucket.total += 1;
        }
      });
    });

    // Calcul du max sur toutes les courbes disponibles
    const allValues = [
      ...datasets.traffic.map((d) => d.total),
      ...datasets.acquisition.map((d) => d.total),
      ...datasets.engagement.map((d) => d.total),
    ];
    const maxVal = Math.max(...allValues, 10);

    const toPoints = (ds) =>
      ds.map((d, i) => {
        const x = (i / (buckets.length - 1)) * GRAPH_WIDTH;
        const y = GRAPH_HEIGHT - (d.total / maxVal) * (GRAPH_HEIGHT - 20) - 10;
        return { x, y, value: d.total, label: d.label, isFocus: d.isFocus };
      });

    return {
      traffic: toPoints(datasets.traffic),
      acquisition: toPoints(datasets.acquisition),
      engagement: toPoints(datasets.engagement),
      buckets: datasets.traffic,
    };
  }, [trackers, viewMode, selectedDate]);

  // --- RENDERERS ---

  const renderSummary = () => {
    return (
      <View style={styles.card}>
        <View style={styles.bigKpiContainer}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>CONVERSION</Text>
            <Text style={[styles.kpiValue, { color: '#FFD60A' }]}>{data.conversionRate}%</Text>
            <Percent size={16} color="rgba(255,255,255,0.3)" style={styles.kpiIconAbs} />
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TEMPS MOY.</Text>
            <Text style={[styles.kpiValue, { color: '#AF52DE' }]}>{data.time.total}s</Text>
            <Timer size={16} color="rgba(255,255,255,0.3)" style={styles.kpiIconAbs} />
          </View>
        </View>

        <View style={styles.gridStats}>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Eye size={14} color="#32ADE6" />
              <Text style={styles.statLabelMini}>Vues Profil</Text>
            </View>
            <Text style={styles.statText}>{data.traffic.total}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <UserPlus size={14} color="#34C759" />
              <Text style={styles.statLabelMini}>Inscrits</Text>
            </View>
            <Text style={styles.statText}>+{data.acquisition.total}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <MousePointer2 size={14} color="#AF52DE" />
              <Text style={styles.statLabelMini}>Clics Onglets</Text>
            </View>
            <Text style={styles.statText}>{data.engagement.total}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <UserMinus size={14} color="#FF3B30" />
              <Text style={styles.statLabelMini}>Départs</Text>
            </View>
            <Text style={styles.statText}>-{data.churn.total}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderDonut = (itemsObj, total) => {
    if (total === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Aucun clic enregistré</Text>
        </View>
      );

    const itemsArray = Object.values(itemsObj).sort((a, b) => b.val - a.val);
    let currentAngle = 0;

    const p2cDonut = (cx, cy, r, angle) => {
      const a = ((angle - 90) * Math.PI) / 180.0;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    };
    const drawDonutArc = (startAngle, endAngle) => {
      const start = p2cDonut(CENTER, CENTER, RADIUS, endAngle);
      const end = p2cDonut(CENTER, CENTER, RADIUS, startAngle);
      const large = endAngle - startAngle <= 180 ? '0' : '1';
      return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${large} 0 ${end.x} ${end.y}`;
    };

    return (
      <View style={styles.card}>
        <View style={styles.chartRow}>
          <View style={[styles.chartContainer, { width: CHART_SIZE, height: CHART_SIZE }]}>
            <Svg width={CHART_SIZE} height={CHART_SIZE}>
              <G rotation={0} origin={`${CENTER}, ${CENTER}`}>
                {itemsArray.map((item, index) => {
                  const pct = item.val / total;
                  const sweep = pct * 360;
                  const path = drawDonutArc(currentAngle, currentAngle + sweep - 2);
                  currentAngle += sweep;
                  return (
                    <Path
                      key={index}
                      d={path}
                      stroke={item.color}
                      strokeWidth={STROKE_WIDTH}
                      fill="none"
                      strokeLinecap="round"
                    />
                  );
                })}
              </G>
              <Circle cx={CENTER} cy={CENTER} r={RADIUS - 10} fill="transparent" />
            </Svg>
            <View style={styles.donutCenter}>
              <Text style={styles.donutValue}>{total}</Text>
              <Text style={styles.donutLabel}>Clics</Text>
            </View>
          </View>
          <View style={styles.legend}>
            {itemsArray.slice(0, 4).map((item, index) => (
              <View key={index} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.legendVal}>{item.val}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderCalendarHeatmap = () => {
    const { dailyActivity, maxDailyValue } = data;
    const daysArray = Array.from(dailyActivity.keys()).sort((a, b) => new Date(a) - new Date(b));

    // Détermination de la couleur selon le filtre actif
    let baseRgb = [255, 214, 10]; // Jaune par défaut
    if (activeFilter === 'traffic')
      baseRgb = [50, 173, 230]; // Bleu
    else if (activeFilter === 'acquisition')
      baseRgb = [52, 199, 89]; // Vert
    else if (activeFilter === 'engagement')
      baseRgb = [175, 82, 222]; // Violet
    else if (activeFilter === 'churn') baseRgb = [255, 59, 48]; // Rouge

    const [r, g, b] = baseRgb;

    const filteredHeatmap = daysArray
      .map((dateKey) => {
        const dayData = dailyActivity.get(dateKey);
        let value = 0;
        if (dayData) {
          // CORRECTION FILTRE ICI : Si 'all', on prend le total, sinon on va chercher dans la map 'types'
          if (activeFilter === 'all') value = dayData.total;
          else value = dayData.types[activeFilter] || 0;
        }

        const normalizedValue = maxDailyValue > 0 ? value / maxDailyValue : 0;
        let opacity = value > 0 ? 0.2 + normalizedValue * 0.8 : 0.1;
        if (value > 0 && opacity < 0.3) opacity = 0.3;

        return { opacity: opacity };
      })
      .slice(-30);

    return (
      <View style={styles.card}>
        <View style={styles.calendarContainer}>
          <Text style={styles.chartTitle}>
            Activité 30 jours (
            {activeFilter === 'all'
              ? 'Tout'
              : VISIBILITY_TYPES.find((t) => t.id === activeFilter)?.name}
            )
          </Text>
          <View style={styles.grid}>
            {filteredHeatmap.map((day, i) => (
              <View
                key={i}
                style={[styles.cell, { backgroundColor: `rgba(${r}, ${g}, ${b}, ${day.opacity})` }]}
              />
            ))}
          </View>
        </View>
      </View>
    );
  };

  // 3. VUE COURBES AVEC FILTRE ACTIF
  const renderMultiCurves = () => {
    const { traffic, acquisition, engagement, buckets } = curvesData;

    const renderFocusPoint = (points, color) => {
      const focusPoint = points.find((p) => p.isFocus);
      if (focusPoint)
        return (
          <Circle
            cx={focusPoint.x}
            cy={focusPoint.y}
            r={5}
            fill={color}
            stroke="#FFF"
            strokeWidth={2}
          />
        );
      return null;
    };

    const allCurvesMap = [
      { id: 'traffic', data: traffic, color: '#32ADE6', label: 'Vues' },
      { id: 'acquisition', data: acquisition, color: '#34C759', label: 'Nouveaux' },
      { id: 'engagement', data: engagement, color: '#AF52DE', label: 'Clics' },
    ];

    // Filtrer les courbes à afficher selon le chip actif
    const visibleCurves =
      activeFilter === 'all' ? allCurvesMap : allCurvesMap.filter((c) => c.id === activeFilter);

    if (visibleCurves.length === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Pas de données</Text>
        </View>
      );

    return (
      <View style={styles.card}>
        <View style={styles.curveContainer}>
          <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
            {visibleCurves.map((curve) => (
              <Path
                key={curve.id}
                d={getSvgPath(curve.data)}
                stroke={curve.color}
                strokeWidth={3}
                fill="none"
              />
            ))}
            {viewMode === 'daily' &&
              visibleCurves.map((curve) => (
                <G key={`focus-${curve.id}`}>{renderFocusPoint(curve.data, curve.color)}</G>
              ))}
          </Svg>
          <View style={styles.xAxis}>
            {buckets.map((p, i) => {
              const isFocus = p.isFocus;
              return (
                <Text
                  key={i}
                  style={[
                    styles.xAxisLabel,
                    {
                      left: (i / (buckets.length - 1)) * GRAPH_WIDTH - 10,
                      textAlign: 'center',
                      width: 20,
                      color: isFocus ? '#FFF' : 'rgba(255,255,255,0.4)',
                      fontWeight: isFocus ? 'bold' : 'normal',
                    },
                  ]}
                >
                  {p.label}
                </Text>
              );
            })}
          </View>
          {/* LÉGENDE DYNAMIQUE */}
          <View style={styles.miniLegend}>
            {visibleCurves.map((curve) => (
              <View key={curve.id} style={styles.miniLegendItem}>
                <View style={[styles.dot, { backgroundColor: curve.color }]} />
                <Text style={styles.miniLegendText}>{curve.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderContent = () => {
    const safeViewId = currentViewObj.id;
    if (safeViewId === 'summary') return renderSummary();
    if (safeViewId === 'distribution')
      return (
        <View style={styles.card}>{renderDonut(data.engagement.items, data.engagement.total)}</View>
      );
    if (safeViewId === 'calendar_view') return renderCalendarHeatmap();
    if (safeViewId === 'all_curves') return renderMultiCurves();
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyText}>Aucune donnée</Text>
      </View>
    );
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

      {/* CONDITION DE FILTRAGE : POUR CALENDAR ET EVOLUTION */}
      {(currentView === 'calendar_view' || currentView === 'all_curves') && (
        <View style={{ marginBottom: 15, height: 40, alignItems: 'center' }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 10 }}
          >
            {VISIBILITY_TYPES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeFilter === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    isActive && { backgroundColor: cat.color, borderColor: cat.color },
                  ]}
                  onPress={() => setActiveFilter(cat.id)}
                >
                  <Icon size={14} color={isActive ? '#000' : 'rgba(255,255,255,0.7)'} />
                  <Text
                    style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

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
  content: { minHeight: 150, justifyContent: 'center' },
  card: { gap: 12 },

  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  categoryChipText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  categoryChipTextActive: { color: '#000', fontWeight: '700' },

  bigKpiContainer: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  kpiLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  kpiValue: { fontSize: 28, fontWeight: '800' },
  kpiIconAbs: { position: 'absolute', top: 10, right: 10 },

  gridStats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  statBox: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabelMini: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  statText: { color: 'white', fontWeight: '700', fontSize: 16 },

  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    width: '100%',
  },
  chartContainer: {
    width: CHART_SIZE,
    height: CHART_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  donutCenter: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  donutValue: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  donutLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },

  legend: { gap: 6, flex: 1, paddingLeft: 20 },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  legendName: { color: 'rgba(255,255,255,0.8)', flex: 1, fontSize: 12 },
  legendVal: { color: 'white', fontWeight: '600', fontSize: 12 },

  calendarContainer: { width: '100%', alignItems: 'center', paddingHorizontal: 4 },
  chartTitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginBottom: 5,
    marginTop: 5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 220,
    gap: 4,
    justifyContent: 'center',
    marginTop: 10,
  },
  cell: { width: 24, height: 24, borderRadius: 4 },

  curveContainer: { alignItems: 'center', width: '100%' },
  xAxis: {
    flexDirection: 'row',
    width: GRAPH_WIDTH,
    height: 20,
    marginTop: -10,
    justifyContent: 'space-between',
  },
  xAxisLabel: { position: 'absolute', bottom: 0, color: 'rgba(255,255,255,0.4)', fontSize: 10 },
  miniLegend: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginTop: 10 },
  miniLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniLegendText: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotActive: { backgroundColor: 'white', width: 12 },
  emptyChart: { padding: 20, alignItems: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.5)' },
  separator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 10,
    width: '100%',
  },
});
