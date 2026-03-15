/* ========================= src/components/student-stats/StudentStatsDashboard.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Path, Defs, LinearGradient, Stop, Line } from 'react-native-svg';
import {
  LayoutGrid,
  TrendingUp,
  Calendar,
  CheckCircle,
  Clock,
  BarChart3,
  AlertCircle,
} from 'lucide-react-native';

const { width } = Dimensions.get('window');
const CHART_SIZE = width * 0.45;
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;
const STROKE_WIDTH = 35;
const CENTER = CHART_SIZE / 2;
const RADIUS = (CHART_SIZE - STROKE_WIDTH) / 2;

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

export default function StudentStatsDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [activeFilter, setActiveFilter] = useState('all');

  // --- CONFIGURATION CARROUSEL ---
  const views = useMemo(
    () => [
      { id: 'summary', name: 'Résumé', icon: 'stats-chart', color: '#FFFFFF' },
      { id: 'calendar_view', name: 'Calendrier', icon: 'calendar', color: '#FFD60A' },
      { id: 'all_curves', name: 'Évolution', icon: 'pulse', color: '#32ADE6' },
    ],
    []
  );

  const CALENDAR_FILTERS = [
    { id: 'all', name: 'Tout', icon: LayoutGrid, color: '#FFFFFF' },
    { id: 'presence', name: 'Présence', icon: CheckCircle, color: '#34C759' },
    { id: 'late', name: 'Retard', icon: Clock, color: '#FF9F0A' },
    { id: 'absent', name: 'Absence', icon: AlertCircle, color: '#FF3B30' },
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

  // --- DATA CALCULATIONS ---
  const data = useMemo(() => {
    const stats = {
      periodCount: 0, // Nombre de présences effectives (Present + Retard)
      totalCount: 0,
      lateness: 0,
      absence: 0, // NOUVEAU: Compteur d'absences
      weeklyAvg: 0,
      dailyActivity: new Map(),
      maxDailyValue: 0,
    };

    const startPeriod = new Date(selectedDate);
    const endPeriod = new Date(selectedDate);
    const today = new Date(selectedDate);
    today.setHours(0, 0, 0, 0);

    // Init Calendrier
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      stats.dailyActivity.set(d.toDateString(), { total: 0, presence: 0, late: 0, absent: 0 });
    }

    if (viewMode === 'daily') {
      startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setHours(23, 59, 59, 999);
    } else if (viewMode === 'weekly') {
      const day = startPeriod.getDay();
      const diff = startPeriod.getDate() - day + (day === 0 ? -6 : 1);
      startPeriod.setDate(diff);
      startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setDate(diff + 6);
      endPeriod.setHours(23, 59, 59, 999);
    } else if (viewMode === 'monthly') {
      startPeriod.setDate(1);
      startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setMonth(endPeriod.getMonth() + 1);
      endPeriod.setDate(0);
      endPeriod.setHours(23, 59, 59, 999);
    } else {
      startPeriod.setMonth(0, 1);
      startPeriod.setHours(0, 0, 0, 0);
      endPeriod.setMonth(11, 31);
      endPeriod.setHours(23, 59, 59, 999);
    }

    trackers.forEach((t) => {
      (t.entries || []).forEach((e) => {
        const eDate = new Date(e.date);
        stats.totalCount += 1;

        // Filtre KPIs
        if (eDate >= startPeriod && eDate <= endPeriod) {
          if (e.status === 'absent') {
            stats.absence += 1;
          } else {
            // Si pas absent, c'est une présence (normale ou retard)
            stats.periodCount += 1;
            if (e.status === 'late') stats.lateness += 1;
          }
        }

        // Remplissage Calendrier
        const dateKey = new Date(
          eDate.getFullYear(),
          eDate.getMonth(),
          eDate.getDate()
        ).toDateString();
        if (stats.dailyActivity.has(dateKey)) {
          const currentDay = stats.dailyActivity.get(dateKey);
          currentDay.total += 1;

          if (e.status === 'late') currentDay.late += 1;
          else if (e.status === 'absent') currentDay.absent += 1;
          else currentDay.presence += 1;

          stats.dailyActivity.set(dateKey, currentDay);
          stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
        }
      });
    });

    // Moyenne (basée sur les présences effectives uniquement)
    if (viewMode === 'monthly') stats.weeklyAvg = (stats.periodCount / 4).toFixed(1);
    else if (viewMode === 'yearly') stats.weeklyAvg = (stats.periodCount / 52).toFixed(1);
    else stats.weeklyAvg = stats.periodCount;

    return stats;
  }, [trackers, selectedDate, viewMode]);

  // --- COURBES DATA ---
  const curvesData = useMemo(() => {
    const date = new Date(selectedDate);
    let buckets = [];
    const locale = 'fr-FR';

    if (viewMode === 'monthly') {
      const year = date.getFullYear(),
        month = date.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(year, month, i);
        const label = i === 1 || i === daysInMonth || i % 5 === 0 ? i.toString() : '';
        buckets.push({ date: d, label: label, count: 0 });
      }
    } else if (viewMode === 'weekly') {
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(date.setDate(diff));
      for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
          count: 0,
        });
      }
    } else if (viewMode === 'daily') {
      const start = new Date(date);
      start.setDate(date.getDate() - 3);
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
          count: 0,
          isFocus: i === 3,
        });
      }
    } else {
      const year = date.getFullYear();
      for (let i = 0; i < 12; i++) {
        const d = new Date(year, i, 1);
        buckets.push({
          date: d,
          label: d.toLocaleDateString(locale, { month: 'narrow' }),
          count: 0,
        });
      }
    }

    const datasets = {
      presence: buckets.map((b) => ({ ...b, value: 0 })),
      lateness: buckets.map((b) => ({ ...b, value: 0 })),
      absence: buckets.map((b) => ({ ...b, value: 0 })),
    };

    trackers.forEach((t) => {
      t.entries?.forEach((e) => {
        const eDate = new Date(e.date);
        const bucketIndex = datasets.presence.findIndex((b) => {
          if (viewMode === 'yearly')
            return (
              b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear()
            );
          if (viewMode === 'monthly')
            return b.date.getDate() === eDate.getDate() && b.date.getMonth() === eDate.getMonth();
          return b.date.toDateString() === eDate.toDateString();
        });

        if (bucketIndex !== -1) {
          if (e.status === 'absent') {
            datasets.absence[bucketIndex].value += 1;
          } else {
            datasets.presence[bucketIndex].value += 1;
            if (e.status === 'late') {
              datasets.lateness[bucketIndex].value += 1;
            }
          }
        }
      });
    });

    const allValues = [
      ...datasets.presence.map((d) => d.value),
      ...datasets.lateness.map((d) => d.value),
      ...datasets.absence.map((d) => d.value),
    ];
    const maxVal = Math.max(...allValues, 4);

    const toPoints = (ds) =>
      ds.map((d, i) => ({
        x: buckets.length > 1 ? (i / (buckets.length - 1)) * GRAPH_WIDTH : GRAPH_WIDTH / 2,
        y: GRAPH_HEIGHT - (d.value / maxVal) * (GRAPH_HEIGHT - 20) - 10,
        value: d.value,
        label: d.label,
        isFocus: d.isFocus,
      }));

    return {
      presence: toPoints(datasets.presence),
      lateness: toPoints(datasets.lateness),
      absence: toPoints(datasets.absence),
      buckets: datasets.presence,
    };
  }, [trackers, viewMode, selectedDate]);

  // --- RENDERERS ---

  const renderSummary = () => {
    const periodLabel =
      viewMode === 'monthly'
        ? 'CE MOIS'
        : viewMode === 'weekly'
          ? 'CETTE SEM.'
          : viewMode === 'daily'
            ? 'CE JOUR'
            : 'CETTE ANNÉE';

    return (
      <View style={styles.card}>
        <View style={styles.kpiContainer}>
          <View style={styles.kpiHero}>
            <Text style={styles.kpiLabelHero}>SÉANCES {periodLabel}</Text>
            {/* periodCount ne contient plus les absences */}
            <Text style={[styles.kpiValueHero, { color: '#34C759' }]}>{data.periodCount}</Text>
          </View>
          <View style={styles.separatorVertical} />
          <View style={styles.kpiHero}>
            <Text style={styles.kpiLabelHero}>TOTAL GLOBAL</Text>
            <Text style={[styles.kpiValueHero, { color: '#FFFFFF' }]}>{data.totalCount}</Text>
          </View>
        </View>
        <View style={styles.separator} />
        <View style={styles.gridStats}>
          {/* BLOC 1: MOYENNE */}
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <TrendingUp size={14} color="#34C759" />
              <Text style={styles.statLabelMini}>Moyenne</Text>
            </View>
            <Text style={styles.statText}>{data.weeklyAvg}</Text>
          </View>

          {/* BLOC 2: RETARDS */}
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Clock size={14} color="#FF9F0A" />
              <Text style={styles.statLabelMini}>Retards</Text>
            </View>
            <Text style={styles.statText}>{data.lateness}</Text>
          </View>

          {/* BLOC 3: PRÉSENTS (VALIDÉS) */}
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <CheckCircle size={14} color="#34C759" />
              <Text style={styles.statLabelMini}>Présents</Text>
            </View>
            <Text style={styles.statText}>{data.periodCount}</Text>
          </View>

          {/* BLOC 4: ABSENCES (remplace Max Période) */}
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <AlertCircle size={14} color="#FF3B30" />
              <Text style={styles.statLabelMini}>Absences</Text>
            </View>
            <Text style={[styles.statText, { color: '#FF3B30' }]}>{data.absence}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderCalendarHeatmap = () => {
    const { dailyActivity, maxDailyValue } = data;
    const daysArray = Array.from(dailyActivity.keys()).sort((a, b) => new Date(a) - new Date(b));
    const activeFilterObj =
      CALENDAR_FILTERS.find((f) => f.id === activeFilter) || CALENDAR_FILTERS[0];

    const hexToRgb = (hex) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result
        ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
        : [255, 255, 255];
    };
    const [r, g, b] = hexToRgb(activeFilterObj.color);

    return (
      <View style={styles.card}>
        <View style={styles.chipsContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {CALENDAR_FILTERS.map((cat) => {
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
                  <Icon size={12} color={isActive ? '#000' : 'rgba(255,255,255,0.7)'} />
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

        <View style={styles.calendarContainer}>
          <Text style={[styles.chartTitle, { color: activeFilterObj.color }]}>
            Activité 30 Jours ({activeFilterObj.name})
          </Text>
          <View style={styles.grid}>
            {daysArray.slice(-30).map((dateKey, i) => {
              const dayData = dailyActivity.get(dateKey);
              let val = 0;
              if (dayData) {
                if (activeFilter === 'all') val = dayData.total;
                else if (activeFilter === 'presence') val = dayData.presence;
                else if (activeFilter === 'late') val = dayData.late;
                else if (activeFilter === 'absent') val = dayData.absent;
              }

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
    const { presence, lateness, absence, buckets } = curvesData;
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

    return (
      <View style={styles.card}>
        <View style={styles.curveContainer}>
          <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
            <Path d={getSvgPath(presence)} stroke="#34C759" strokeWidth={3} fill="none" />
            <Path d={getSvgPath(absence)} stroke="#FF3B30" strokeWidth={3} fill="none" />
            <Path d={getSvgPath(lateness)} stroke="#FF9F0A" strokeWidth={3} fill="none" />

            {viewMode === 'daily' && (
              <>
                {renderFocusPoint(presence, '#34C759')}
                {renderFocusPoint(absence, '#FF3B30')}
                {renderFocusPoint(lateness, '#FF9F0A')}
              </>
            )}
          </Svg>

          <View style={styles.xAxis}>
            {presence.map((p, i) => (
              <Text
                key={i}
                style={[
                  styles.xAxisLabel,
                  {
                    left: p.x - 10,
                    width: 20,
                    textAlign: 'center',
                    color: p.isFocus ? '#FFF' : 'rgba(255,255,255,0.4)',
                    fontWeight: p.isFocus ? '700' : '400',
                  },
                ]}
              >
                {p.label}
              </Text>
            ))}
          </View>

          <View style={styles.miniLegend}>
            <View style={styles.miniLegendItem}>
              <View style={[styles.dot, { backgroundColor: '#34C759' }]} />
              <Text style={styles.miniLegendText}>Présence</Text>
            </View>
            <View style={styles.miniLegendItem}>
              <View style={[styles.dot, { backgroundColor: '#FF9F0A' }]} />
              <Text style={styles.miniLegendText}>Retard</Text>
            </View>
            <View style={styles.miniLegendItem}>
              <View style={[styles.dot, { backgroundColor: '#FF3B30' }]} />
              <Text style={styles.miniLegendText}>Absence</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderContent = () => {
    const safeViewId = currentViewObj.id;
    if (safeViewId === 'summary') return renderSummary();
    if (safeViewId === 'calendar_view') return renderCalendarHeatmap();
    if (safeViewId === 'all_curves') return renderCurves();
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

  kpiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    paddingHorizontal: 10,
  },
  kpiHero: { flex: 1, alignItems: 'center' },
  kpiLabelHero: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4,
    textAlign: 'center',
  },
  kpiValueHero: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  kpiUnit: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600', marginTop: -2 },
  separatorVertical: { width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.1)' },
  separator: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 15 },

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

  chipsContainer: { marginBottom: 10, paddingHorizontal: 10 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  categoryChipText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  categoryChipTextActive: { color: '#000', fontWeight: '700' },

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
  xAxisLabel: { position: 'absolute', bottom: 0, fontSize: 10, width: 20, textAlign: 'center' },
  miniLegend: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginTop: 10 },
  miniLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  miniLegendText: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotActive: { backgroundColor: 'white', width: 12 },
  emptyChart: { padding: 20, alignItems: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.5)' },
});
