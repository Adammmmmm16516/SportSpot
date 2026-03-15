/* ========================= src/components/stats/AttendanceDashboard.js ========================= */
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Path, Defs, LinearGradient, Stop, Line } from 'react-native-svg';
import {
  BarChart3,
  PieChart,
  Calendar,
  Activity,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Ticket
} from 'lucide-react-native';
import { theme } from '../../../src/theme/theme';

const { width } = Dimensions.get('window');
const CHART_SIZE = width * 0.45;
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;
const STROKE_WIDTH = 40;
const CENTER = CHART_SIZE / 2;
const RADIUS = (CHART_SIZE - STROKE_WIDTH) / 2;

// --- UTILS MATH ---
const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '52, 199, 89';
};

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

export default function AttendanceDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
  gymOffers = [],
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [activeOfferFilter, setActiveOfferFilter] = useState('all');

  const views = useMemo(
    () => [
      { id: 'summary', name: 'Résumé', icon: BarChart3, color: theme.colors.text },
      { id: 'distribution', name: 'Répartition', icon: PieChart, color: theme.colors.purple },
      { id: 'calendar_view', name: 'Calendrier', icon: Calendar, color: theme.colors.yellow },
      { id: 'all_curves', name: 'Évolution', icon: Activity, color: theme.colors.info },
    ],
    []
  );

  const currentViewObj = views.find((v) => v.id === currentView) || views[0];
  const activeColor = currentViewObj.color || theme.colors.text;

  const nextView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) + 1) % views.length].id
    );
  const previousView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) - 1 + views.length) % views.length].id
    );

  // --- FILTRAGE PAR OFFRE ---
  const filteredEntries = useMemo(() => {
    const allEntries = [];
    const seenIds = new Set();

    trackers.forEach((t) => {
      (t.entries || []).forEach((e) => {
        if (activeOfferFilter !== 'all' && e.offer !== activeOfferFilter) return;
        if (!seenIds.has(e.id)) {
          seenIds.add(e.id);
          allEntries.push({ ...e, type: t.type });
        }
      });
    });
    return allEntries;
  }, [trackers, activeOfferFilter]);

  // --- DATA CALCULATIONS ---
  const data = useMemo(() => {
    const stats = {
      presence: 0, lateness: 0, absence: 0, total: 0,
      distribution: { presence: 0, lateness: 0, absence: 0 },
      dailyActivity: new Map(), maxDailyValue: 0,
    };

    const today = new Date(selectedDate);
    today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      stats.dailyActivity.set(d.toDateString(), { total: 0, types: {} });
    }

    filteredEntries.forEach((e) => {
      const val = Number(e.value) || 0;
      let type = e.type;

      if (type === 'presence') stats.presence += val;
      if (type === 'lateness') stats.lateness += val;
      if (type === 'absence') stats.absence += val;

      if (type === 'presence' || type === 'lateness' || type === 'absence') {
        stats.total += val;
      }

      const eDate = new Date(e.date);
      eDate.setHours(0, 0, 0, 0);
      const dateKey = eDate.toDateString();
      if (stats.dailyActivity.has(dateKey)) {
        const currentDay = stats.dailyActivity.get(dateKey);
        currentDay.total += Math.abs(val);
        currentDay.types[type] = (currentDay.types[type] || 0) + Math.abs(val);
        stats.dailyActivity.set(dateKey, currentDay);
        stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
      }
    });

    stats.distribution.presence = stats.presence;
    stats.distribution.lateness = stats.lateness;
    stats.distribution.absence = stats.absence;

    return stats;
  }, [filteredEntries, selectedDate]);

  // --- COURBES DATA ---
  const curvesData = useMemo(() => {
    const date = new Date(selectedDate);
    let buckets = [];
    const locale = 'fr-FR';

    if (viewMode === 'daily' || viewMode === 'day') {
      const start = new Date(date); start.setDate(date.getDate() - 3);
      for (let i = 0; i < 7; i++) {
        const d = new Date(start); d.setDate(start.getDate() + i);
        buckets.push({ date: d, label: d.toLocaleDateString(locale, { weekday: 'narrow' }), isFocus: i === 3, value: 0 });
      }
    } else if (viewMode === 'weekly' || viewMode === 'week') {
      const day = date.getDay() || 7; const startOfWeek = new Date(date);
      startOfWeek.setDate(date.getDate() - day + 1);
      for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek); d.setDate(startOfWeek.getDate() + i);
        buckets.push({ date: d, label: d.toLocaleDateString(locale, { weekday: 'narrow' }), value: 0 });
      }
    } else if (viewMode === 'monthly' || viewMode === 'month') {
      const year = date.getFullYear(), month = date.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(year, month, i);
        buckets.push({ date: d, label: i === 1 || i === daysInMonth || i % 5 === 0 ? i.toString() : '', value: 0 });
      }
    } else if (viewMode === 'yearly' || viewMode === 'year') {
      const year = date.getFullYear();
      for (let i = 0; i < 12; i++) {
        const d = new Date(year, i, 1);
        buckets.push({ date: d, label: d.toLocaleDateString(locale, { month: 'narrow' }), value: 0 });
      }
    }

    const datasets = {
      presence: buckets.map((b) => ({ ...b })),
      lateness: buckets.map((b) => ({ ...b })),
    };

    filteredEntries.forEach((e) => {
      let type = e.type;
      if (!['presence', 'lateness'].includes(type)) return;

      const eDate = new Date(e.date);
      const bucket = datasets[type].find((b) => {
        if (viewMode.includes('year')) return b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear();
        return b.date.toDateString() === eDate.toDateString();
      });
      if (bucket) bucket.value += 1;
    });

    const allValues = [...datasets.presence.map((d) => d.value), ...datasets.lateness.map((d) => d.value)];
    const maxVal = Math.max(...allValues, 5);

    const toPoints = (ds) =>
      ds.map((d, i) => ({
        x: (i / (buckets.length - 1)) * GRAPH_WIDTH,
        y: GRAPH_HEIGHT - (d.value / maxVal) * (GRAPH_HEIGHT - 20) - 10,
        value: d.value,
        label: d.label,
        isFocus: d.isFocus,
      }));

    return { presence: toPoints(datasets.presence), lateness: toPoints(datasets.lateness), buckets: datasets.presence };
  }, [filteredEntries, viewMode, selectedDate]);

  // --- RENDERERS ---
  const renderSummary = () => {
    const attended = data.presence + data.lateness;
    const totalExpected = attended + data.absence;
    const presenceRate = totalExpected > 0 ? ((attended / totalExpected) * 100).toFixed(0) : '0';
    const avgPerDay = (data.total / 30).toFixed(1);

    return (
      <View style={styles.card}>
        <View style={styles.kpiContainer}>
          <View style={styles.kpiHero}>
            <Text style={styles.kpiLabelHero}>TAUX DE PRÉSENCE</Text>
            <Text style={[styles.kpiValueHero, { color: theme.colors.primary }]}>{presenceRate}%</Text>
          </View>
          <View style={styles.separatorVertical} />
          <View style={styles.kpiHero}>
            <Text style={styles.kpiLabelHero}>PASSAGES TOTAL</Text>
            <Text style={[styles.kpiValueHero, { color: theme.colors.text }]}>{attended}</Text>
          </View>
        </View>

        <View style={styles.separator} />

        <View style={styles.gridStats}>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <CheckCircle2 size={14} color={theme.colors.primary} />
              <Text style={styles.statLabelMini}>Présents</Text>
            </View>
            <Text style={styles.statText}>{data.presence}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Clock size={14} color={theme.colors.warning} />
              <Text style={styles.statLabelMini}>Retards</Text>
            </View>
            <Text style={styles.statText}>{data.lateness}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <XCircle size={14} color={theme.colors.danger} />
              <Text style={styles.statLabelMini}>Absents</Text>
            </View>
            <Text style={styles.statText}>{data.absence}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <BarChart3 size={14} color={theme.colors.purple} />
              <Text style={styles.statLabelMini}>Moy/J</Text>
            </View>
            <Text style={styles.statText}>{avgPerDay}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderDonut = () => {
    if (data.total === 0) return <View style={styles.emptyChart}><Text style={styles.emptyText}>Aucune donnée</Text></View>;
    const distribution = [
      { label: 'Présence', val: data.presence, color: theme.colors.primary },
      { label: 'Retards', val: data.lateness, color: theme.colors.warning },
      { label: 'Absences', val: data.absence, color: theme.colors.danger },
    ].filter((d) => d.val > 0);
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
                {distribution.map((item, index) => {
                  const pct = item.val / data.total; const sweep = pct * 360;
                  if (sweep < 1) return null;
                  const path = drawDonutArc(currentAngle, currentAngle + sweep - 2);
                  currentAngle += sweep;
                  return <Path key={index} d={path} stroke={item.color} strokeWidth={STROKE_WIDTH} fill="none" strokeLinecap="round" />;
                })}
              </G>
              <Circle cx={CENTER} cy={CENTER} r={RADIUS - STROKE_WIDTH / 2 - 5} fill="transparent" />
            </Svg>
            <View style={styles.donutCenter}>
              <Text style={styles.donutValue}>{data.total}</Text>
              <Text style={styles.donutLabel}>Total</Text>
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
    const activeOfferObj = gymOffers.find((o) => o.id === activeOfferFilter);
    const calendarColor = activeOfferObj ? activeOfferObj.color : theme.colors.primary;
    const rgbColor = hexToRgb(calendarColor);
    const filterLabel = activeOfferObj ? activeOfferObj.name : 'Total';

    return (
      <View style={styles.card}>
        <View style={styles.calendarContainer}>
          <Text style={[styles.chartTitle, { color: calendarColor }]}>Passages 30J ({filterLabel})</Text>
          <View style={styles.grid}>
            {daysArray.slice(-30).map((dateKey, i) => {
              const dayData = dailyActivity.get(dateKey);
              const val = dayData ? dayData.total : 0;
              const opacity = val > 0 ? 0.3 + (val / (maxDailyValue || 1)) * 0.7 : 0.1;
              return <View key={i} style={[styles.cell, { backgroundColor: `rgba(${rgbColor}, ${opacity})` }]} />;
            })}
          </View>
        </View>
      </View>
    );
  };

  const renderCurves = () => {
    const { presence, lateness, buckets } = curvesData;
    if (presence.every((p) => p.value === 0) && lateness.every((p) => p.value === 0))
      return <View style={styles.emptyChart}><Text style={styles.emptyText}>Pas de données</Text></View>;

    const renderFocusPoint = (points, color) => {
      const focusPoint = points.find((p) => p.isFocus);
      if (focusPoint) return <Circle cx={focusPoint.x} cy={focusPoint.y} r={5} fill={color} stroke={theme.colors.text} strokeWidth={2} />;
      return null;
    };

    return (
      <View style={styles.card}>
        <View style={styles.curveContainer}>
          <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT + 20}>
            <Path d={getSvgPath(presence)} stroke={theme.colors.primary} strokeWidth={3} fill="none" />
            <Path d={getSvgPath(lateness)} stroke={theme.colors.warning} strokeWidth={3} fill="none" />
            {viewMode === 'daily' && (
              <>
                {renderFocusPoint(presence, theme.colors.primary)}
                {renderFocusPoint(lateness, theme.colors.warning)}
              </>
            )}
          </Svg>
          <View style={styles.xAxis}>
            {buckets.map((p, i) => (
              <Text
                key={i}
                style={[
                  styles.xAxisLabel,
                  { left: (i / (buckets.length - 1)) * GRAPH_WIDTH - 10, textAlign: 'center', width: 20, color: p.isFocus ? theme.colors.text : theme.colors.textDim, fontWeight: p.isFocus ? 'bold' : 'normal' },
                ]}
              >
                {p.label}
              </Text>
            ))}
          </View>
          <View style={styles.miniLegend}>
            <View style={styles.miniLegendItem}><View style={[styles.dot, { backgroundColor: theme.colors.primary }]} /><Text style={styles.miniLegendText}>Présents</Text></View>
            <View style={styles.miniLegendItem}><View style={[styles.dot, { backgroundColor: theme.colors.warning }]} /><Text style={styles.miniLegendText}>Retards</Text></View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={previousView} style={styles.navArrow}>
          <ChevronLeft size={20} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={styles.titleWrapper}>
          <currentViewObj.icon size={16} color={activeColor} style={{ marginRight: 8 }} />
          <Text style={styles.title}>{currentViewObj.name}</Text>
        </View>
        <TouchableOpacity onPress={nextView} style={styles.navArrow}>
          <ChevronRight size={20} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <View style={{ marginBottom: 15, height: 40, alignItems: 'center' }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 10 }}>
          <TouchableOpacity
            style={[styles.categoryChip, activeOfferFilter === 'all' && { backgroundColor: `rgba(${hexToRgb(theme.colors.primary)}, 0.15)`, borderColor: theme.colors.primary }]}
            onPress={() => setActiveOfferFilter('all')}
          >
            <LayoutGrid size={14} color={activeOfferFilter === 'all' ? theme.colors.primary : theme.colors.textDim} />
            <Text style={[styles.categoryChipText, activeOfferFilter === 'all' && styles.categoryChipTextActive]}>Toutes</Text>
          </TouchableOpacity>
          {gymOffers.map((offer) => {
            const isActive = activeOfferFilter === offer.id;
            const color = offer.color || theme.colors.primary;
            const textColor = isActive ? color : theme.colors.textDim;
            return (
              <TouchableOpacity
                key={offer.id}
                style={[styles.categoryChip, isActive && { backgroundColor: `rgba(${hexToRgb(color)}, 0.15)`, borderColor: color }]}
                onPress={() => setActiveOfferFilter(offer.id)}
              >
                <Ticket size={14} color={textColor} />
                <Text style={[styles.categoryChipText, { color: textColor, fontWeight: isActive ? '700' : '600' }]}>{offer.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.content}>{currentView === 'summary' ? renderSummary() : currentView === 'distribution' ? renderDonut() : currentView === 'calendar_view' ? renderCalendar() : renderCurves()}</View>
      <View style={styles.dots}>
        {views.map((v) => <View key={v.id} style={[styles.dotIndicator, v.id === currentViewObj.id && styles.dotActive]} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: theme.radii.xxl, padding: 16, marginBottom: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  navArrow: { padding: 4 },
  titleWrapper: { flexDirection: 'row', alignItems: 'center' },
  title: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  content: { minHeight: 150, justifyContent: 'center' },
  card: { gap: 12 },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: theme.radii.lg, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: theme.colors.border },
  categoryChipText: { color: theme.colors.textDim, fontSize: 12, fontWeight: '600' },
  categoryChipTextActive: { fontWeight: '700' },
  kpiContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 10, paddingHorizontal: 10 },
  kpiHero: { alignItems: 'center', flex: 1 },
  kpiLabelHero: { color: theme.colors.textDim, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4, textAlign: 'center' },
  kpiValueHero: { fontSize: 32, fontWeight: '900' },
  separatorVertical: { width: 1, height: 40, backgroundColor: theme.colors.border },
  gridStats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  statBox: { width: '48%', backgroundColor: theme.colors.border, borderRadius: theme.radii.md, padding: 12, gap: 4 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabelMini: { color: theme.colors.textDim, fontSize: 12 },
  statText: { color: theme.colors.text, fontWeight: '700', fontSize: 16 },
  chartRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', width: '100%' },
  chartContainer: { justifyContent: 'center', alignItems: 'center' },
  donutCenter: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  donutValue: { color: theme.colors.text, fontWeight: 'bold', fontSize: 16 },
  donutLabel: { color: theme.colors.textDim, fontSize: 10 },
  legend: { gap: 6, flex: 1, paddingLeft: 20 },
  legendItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  legendName: { color: theme.colors.textLight, flex: 1, fontSize: 12 },
  legendVal: { color: theme.colors.text, fontWeight: '600', fontSize: 12 },
  calendarContainer: { width: '100%', alignItems: 'center', paddingHorizontal: 4 },
  chartTitle: { color: theme.colors.textDim, fontSize: 12, marginBottom: 5, marginTop: 5, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 220, gap: 4, justifyContent: 'center', marginTop: 10 },
  cell: { width: 24, height: 24, borderRadius: 4 },
  curveContainer: { alignItems: 'center', width: '100%' },
  xAxis: { flexDirection: 'row', width: GRAPH_WIDTH, height: 20, marginTop: -10, justifyContent: 'space-between' },
  xAxisLabel: { position: 'absolute', bottom: 0, color: theme.colors.textDim, fontSize: 10 },
  miniLegend: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginTop: 10 },
  miniLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniLegendText: { color: theme.colors.textDim, fontSize: 11 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.border },
  dotActive: { backgroundColor: theme.colors.text, width: 12 },
  emptyChart: { padding: 20, alignItems: 'center' },
  emptyText: { color: theme.colors.textDim },
  separator: { height: 1, backgroundColor: theme.colors.border, marginVertical: 10, width: '100%' },
});