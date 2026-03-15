/* ========================= src/components/stats/PerformanceDashboard.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

const { width } = Dimensions.get('window');
const CHART_SIZE = width * 0.35;
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;
const STROKE_WIDTH = 12;
const RADIUS = (CHART_SIZE - STROKE_WIDTH) / 2;
const CENTER = CHART_SIZE / 2;

// --- UTILS MATH (Courbes de Bézier) ---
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
  if (points.length === 0) return '';
  if (points.length === 1) return `M 0,${points[0].y} L ${GRAPH_WIDTH},${points[0].y}`;
  return points.reduce(
    (acc, point, i, a) =>
      i === 0 ? `M ${point.x},${point.y}` : `${acc} ${createBezierCommand(point, i, a)}`,
    ''
  );
};

export default function PerformanceDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [selectedCalendarCategory, setSelectedCalendarCategory] = useState('all');

  // VUES (Adapté Sport)
  const views = useMemo(
    () => [
      { id: 'summary', name: 'Résumé Global', icon: 'stats-chart', color: '#FFFFFF' },
      { id: 'strength', name: 'Force / Muscu', icon: 'barbell', color: '#FF3B30' }, // Rouge intense
      { id: 'cardio', name: 'Cardio / Endurance', icon: 'bicycle', color: '#007AFF' }, // Bleu Sport
      { id: 'bodyweight', name: 'Poids du Corps', icon: 'body', color: '#34C759' }, // Vert
      { id: 'calendar_view', name: 'Fréquence', icon: 'calendar', color: '#FFD60A' },
      { id: 'all_curves', name: 'Progression', icon: 'pulse', color: '#BF5AF2' },
    ],
    []
  );

  // CATEGORIES HEATMAP
  const EXERCISE_TYPES = useMemo(
    () => [
      { id: 'all', name: 'Total', icon: 'trophy', color: '#FFFFFF' },
      { id: 'strength', name: 'Muscu', icon: 'barbell', color: '#FF3B30' },
      { id: 'cardio', name: 'Cardio', icon: 'bicycle', color: '#007AFF' },
      { id: 'crossfit', name: 'Crossfit', icon: 'flash', color: '#FF9500' },
      { id: 'mobility', name: 'Mobilité', icon: 'accessibility', color: '#34C759' },
    ],
    []
  );

  const currentViewObj = views.find((v) => v.id === currentView) || views[0];
  useEffect(() => {
    if (!views.find((v) => v.id === currentView)) setCurrentView('summary');
  }, [viewMode, views]);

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
      strength: { total: 0, items: {} }, // Total = Volume (Sets * Reps * Kg) ou Max cumulé
      cardio: { total: 0, items: {} }, // Total = Km ou Minutes
      bodyweight: { total: 0, items: {} },
      other: { total: 0, items: {} },
      totalActivity: 0,
      dailyActivity: new Map(),
      maxDailyValue: 0,
    };

    // Mapping des noms pour l'affichage propre
    const catNameMap = {
      bench: 'Développé Couché',
      squat: 'Squat',
      deadlift: 'Soulevé de Terre',
      running: 'Course',
      cycling: 'Vélo',
      swimming: 'Natation',
      pullups: 'Tractions',
      pushups: 'Pompes',
      abs: 'Abdos',
    };

    const getCategoryColor = (catId) => {
      const c = {
        bench: '#FF3B30',
        squat: '#FF9500',
        deadlift: '#AF52DE',
        running: '#007AFF',
        cycling: '#5AC8FA',
        swimming: '#32ADE6',
        pullups: '#34C759',
        pushups: '#30D158',
      };
      return c[catId] || '#8E8E93';
    };

    const today = new Date(selectedDate);
    today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      stats.dailyActivity.set(d.toDateString(), { total: 0, types: {} });
    }

    trackers.forEach((t) => {
      const val = Number(t.currentValue) || 0;
      const catId = t.category || 'other';
      let type = t.type;

      if (!['strength', 'cardio', 'bodyweight'].includes(type)) type = 'other';

      let target = stats[type] || stats.other;

      if (target) {
        target.total += val;
        stats.totalActivity += val;

        if (!target.items[catId])
          target.items[catId] = {
            val: 0,
            name: catNameMap[catId] || t.name,
            color: getCategoryColor(catId),
          };
        target.items[catId].val += val;
      }

      // Historique Heatmap (Fréquence d'entrainement)
      if (t.entries) {
        t.entries.forEach((e) => {
          const eDate = new Date(e.date);
          eDate.setHours(0, 0, 0, 0);
          const dateKey = eDate.toDateString();
          const entryValue = Number(e.value) || 0;
          if (stats.dailyActivity.has(dateKey)) {
            const currentDay = stats.dailyActivity.get(dateKey);
            // En sport, on additionne souvent le volume, mais pour la heatmap on veut juste savoir "si" on a fait du sport
            // Ici on additionne la valeur pour intensité
            currentDay.total += Math.abs(entryValue);
            currentDay.types[type] = (currentDay.types[type] || 0) + Math.abs(entryValue);
            stats.dailyActivity.set(dateKey, currentDay);
            stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
          }
        });
      }
    });

    return stats;
  }, [trackers, selectedDate]);

  // --- CURVES (Progression) ---
  const curvesData = useMemo(() => {
    const date = new Date(selectedDate);
    let buckets = [];
    const locale = 'fr-FR';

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
        });
      }
    } else if (viewMode === 'weekly' || viewMode === 'week') {
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(date.setDate(diff));
      for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        buckets.push({ date: d, label: d.toLocaleDateString(locale, { weekday: 'narrow' }) });
      }
    } else if (viewMode === 'monthly' || viewMode === 'month') {
      const year = date.getFullYear(),
        month = date.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(year, month, i);
        buckets.push({
          date: d,
          label: i % 5 === 0 || i === 1 || i === daysInMonth ? i.toString() : '',
        });
      }
    } else if (viewMode === 'yearly' || viewMode === 'year') {
      const year = date.getFullYear();
      for (let i = 0; i < 12; i++) {
        const d = new Date(year, i, 1);
        buckets.push({ date: d, label: d.toLocaleDateString(locale, { month: 'narrow' }) });
      }
    }

    const datasets = {
      strength: buckets.map((b) => ({ ...b, value: 0 })),
      cardio: buckets.map((b) => ({ ...b, value: 0 })),
      bodyweight: buckets.map((b) => ({ ...b, value: 0 })),
    };

    trackers.forEach((t) => {
      let type = t.type;
      if (!['strength', 'cardio', 'bodyweight'].includes(type)) return;

      t.entries?.forEach((e) => {
        if (!e.date) return;
        const eDate = new Date(e.date);
        const entryValue = Number(e.value) || 0;
        const bucketIndex = datasets[type].findIndex((b) => {
          if (viewMode.includes('year')) return b.date.getMonth() === eDate.getMonth();
          return b.date.toDateString() === eDate.toDateString();
        });
        if (bucketIndex !== -1) datasets[type][bucketIndex].value += entryValue;
      });
    });

    const allValues = [
      ...datasets.strength.map((d) => d.value),
      ...datasets.cardio.map((d) => d.value),
      ...datasets.bodyweight.map((d) => d.value),
    ];
    const maxVal = Math.max(...allValues, 10);

    const toPoints = (ds) =>
      ds.map((d, i) => {
        const x = (i / (buckets.length - 1)) * GRAPH_WIDTH;
        return {
          x: x,
          y: GRAPH_HEIGHT - (d.value / maxVal) * (GRAPH_HEIGHT - 20) - 10,
          rawValue: d.value,
          label: d.label,
          isFocus: d.isFocus,
        };
      });

    return {
      strength: toPoints(datasets.strength),
      cardio: toPoints(datasets.cardio),
      bodyweight: toPoints(datasets.bodyweight),
      buckets: datasets.strength,
    };
  }, [trackers, viewMode, selectedDate]);

  // --- RENDERERS ---
  const renderDonut = (itemsObj, total) => {
    if (total === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Aucune perf</Text>
        </View>
      );
    const itemsArray = Object.values(itemsObj).sort((a, b) => b.val - a.val);
    let currentAngle = 0;
    const polarToCartesian = (cx, cy, r, angleInDegrees) => {
      var angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
      return { x: cx + r * Math.cos(angleInRadians), y: cy + r * Math.sin(angleInRadians) };
    };
    const describeArc = (x, y, r, startAngle, endAngle) => {
      var start = polarToCartesian(x, y, r, endAngle);
      var end = polarToCartesian(x, y, r, startAngle);
      var large = endAngle - startAngle <= 180 ? '0' : '1';
      return ['M', start.x, start.y, 'A', r, r, 0, large, 0, end.x, end.y].join(' ');
    };
    return (
      <View style={styles.chartRow}>
        <View style={styles.chartContainer}>
          <Svg height={CHART_SIZE} width={CHART_SIZE}>
            <G rotation={0} origin={`${CENTER}, ${CENTER}`}>
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={STROKE_WIDTH}
                fill="none"
              />
              {itemsArray.map((item, index) => {
                const pct = item.val / total;
                const sweep = pct * 360;
                if (sweep < 1) return null;
                const path = describeArc(
                  CENTER,
                  CENTER,
                  RADIUS,
                  currentAngle,
                  currentAngle + sweep - 2
                );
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
          </Svg>
          <View style={styles.donutCenter}>
            <Text style={styles.donutValue}>{total}</Text>
            <Text style={styles.donutLabel}>Vol/Dist</Text>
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
    );
  };

  const renderCalendarHeatmap = () => {
    const { dailyActivity, maxDailyValue } = data;
    const daysArray = Array.from(dailyActivity.keys()).sort((a, b) => new Date(a) - new Date(b));
    const selectedOption = EXERCISE_TYPES.find((opt) => opt.id === selectedCalendarCategory);
    const calendarColor = selectedOption?.color || '#FFD60A';

    const hexToRgb = (hex) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result
        ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
        : [255, 59, 48];
    };
    const [r, g, b] = hexToRgb(calendarColor);

    const filteredHeatmap = daysArray
      .map((dateKey) => {
        const dayData = dailyActivity.get(dateKey);
        let value = 0;
        if (dayData) {
          if (selectedCalendarCategory === 'all') value = dayData.total;
          else value = dayData.types[selectedCalendarCategory] || 0;
        }
        const normalizedValue = maxDailyValue > 0 ? value / maxDailyValue : 0;
        let opacity = value > 0 ? 0.2 + normalizedValue * 0.8 : 0.1;
        return { opacity: opacity };
      })
      .slice(-30);

    return (
      <View style={styles.calendarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.calendarScrollContent}
          style={styles.calendarScrollMenu}
        >
          {EXERCISE_TYPES.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.calendarMenuButton,
                selectedCalendarCategory === option.id && { borderColor: option.color },
              ]}
              onPress={() => setSelectedCalendarCategory(option.id)}
            >
              <Ionicons
                name={option.icon}
                size={14}
                color={
                  selectedCalendarCategory === option.id ? option.color : 'rgba(255,255,255,0.7)'
                }
              />
              <Text
                style={[
                  styles.calendarMenuText,
                  selectedCalendarCategory === option.id && { color: option.color },
                ]}
              >
                {option.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={[styles.chartTitle, { color: calendarColor }]}>
          Fréquence 30J ({selectedOption?.name})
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
    );
  };

  const renderMultiCurves = () => {
    if (!curvesData || curvesData.buckets.length === 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Pas de données</Text>
        </View>
      );
    const { strength, cardio, bodyweight, buckets } = curvesData;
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
      <View style={styles.curveContainer}>
        <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
          <Path d={getSvgPath(strength)} stroke="#FF3B30" strokeWidth={3} fill="none" />
          <Path d={getSvgPath(cardio)} stroke="#007AFF" strokeWidth={3} fill="none" />
          <Path d={getSvgPath(bodyweight)} stroke="#34C759" strokeWidth={3} fill="none" />
          {viewMode === 'daily' && (
            <>
              {renderFocusPoint(strength, '#FF3B30')}
              {renderFocusPoint(cardio, '#007AFF')}
              {renderFocusPoint(bodyweight, '#34C759')}
            </>
          )}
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
        <View style={styles.miniLegend}>
          <View style={styles.miniLegendItem}>
            <View style={[styles.dot, { backgroundColor: '#FF3B30' }]} />
            <Text style={styles.miniLegendText}>Force</Text>
          </View>
          <View style={styles.miniLegendItem}>
            <View style={[styles.dot, { backgroundColor: '#007AFF' }]} />
            <Text style={styles.miniLegendText}>Cardio</Text>
          </View>
          <View style={styles.miniLegendItem}>
            <View style={[styles.dot, { backgroundColor: '#34C759' }]} />
            <Text style={styles.miniLegendText}>PdC</Text>
          </View>
        </View>
      </View>
    );
  };

  const activeColor = currentViewObj.color || '#FFF';

  const renderContent = () => {
    const safeViewId = currentViewObj.id;
    if (safeViewId === 'summary') {
      return (
        <View style={styles.card}>
          <View style={styles.balanceContainer}>
            <Text style={styles.balanceLabel}>Volume / Activité Total</Text>
            <Text style={[styles.balanceValue, { color: '#FF3B30' }]}>{data.totalActivity}</Text>
          </View>
          <View style={styles.gridStats}>
            <View style={styles.statBox}>
              <View style={styles.iconRow}>
                <Ionicons name="barbell" size={14} color="#FF3B30" />
                <Text style={styles.statLabelMini}>Force (kg)</Text>
              </View>
              <Text style={styles.statText}>{data.strength.total}</Text>
            </View>
            <View style={styles.statBox}>
              <View style={styles.iconRow}>
                <Ionicons name="bicycle" size={14} color="#007AFF" />
                <Text style={styles.statLabelMini}>Cardio (km/min)</Text>
              </View>
              <Text style={styles.statText}>{data.cardio.total}</Text>
            </View>
            <View style={styles.statBox}>
              <View style={styles.iconRow}>
                <Ionicons name="body" size={14} color="#34C759" />
                <Text style={styles.statLabelMini}>Poids Corps</Text>
              </View>
              <Text style={styles.statText}>{data.bodyweight.total}</Text>
            </View>
            <View style={styles.statBox}>
              <View style={styles.iconRow}>
                <Ionicons name="ellipsis-horizontal" size={14} color="#BF5AF2" />
                <Text style={styles.statLabelMini}>Autre</Text>
              </View>
              <Text style={styles.statText}>{data.other.total}</Text>
            </View>
          </View>
        </View>
      );
    }
    if (safeViewId === 'all_curves') return <View style={styles.card}>{renderMultiCurves()}</View>;
    if (safeViewId === 'calendar_view')
      return <View style={styles.card}>{renderCalendarHeatmap()}</View>;

    const statsMap = { strength: data.strength, cardio: data.cardio, bodyweight: data.bodyweight };
    const currentData = statsMap[safeViewId];
    if (currentData)
      return <View style={styles.card}>{renderDonut(currentData.items, currentData.total)}</View>;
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
  calendarContainer: { width: '100%', alignItems: 'center', paddingHorizontal: 4 },
  calendarScrollMenu: { height: 40, width: '100%', marginBottom: 12 },
  calendarScrollContent: { paddingHorizontal: 8 },
  calendarMenuButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  calendarMenuText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },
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
  balanceContainer: { alignItems: 'center', marginBottom: 8 },
  balanceLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  balanceValue: { fontSize: 32, fontWeight: '800', marginTop: 4 },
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
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotActive: { backgroundColor: 'white', width: 12 },
  emptyChart: { padding: 20, alignItems: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.5)' },
});
