/* ========================= src/components/stats/MerchDashboard.js ========================= */
import { Ionicons } from '@expo/vector-icons';
import {
  Shirt,
  Zap,
  Watch,
  Package,
  LayoutGrid,
  ShoppingCart,
  Tag,
  Archive,
  CreditCard,
  Dumbbell,
  PieChart,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText, Line } from 'react-native-svg';

const { width } = Dimensions.get('window');
const CHART_SIZE = width * 0.45; // Taille unifiée
const GRAPH_WIDTH = width - 60;
const GRAPH_HEIGHT = 120;
const STROKE_WIDTH = 40; // Design "épais" comme Revenue/Visibility
const CENTER = CHART_SIZE / 2;
const RADIUS = (CHART_SIZE - STROKE_WIDTH) / 2;

// --- UTILS MATH (SVG ARCS) ---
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

// --- UTILS COLORS ---
const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '255, 255, 255';
};

// --- UTILS MATH (COURBES) ---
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

export default function MerchDashboard({
  trackers = [],
  viewMode = 'daily',
  selectedDate = new Date(),
  merchCatalog = [],
}) {
  const [currentView, setCurrentView] = useState('summary');
  const [activeCategory, setActiveCategory] = useState('all');

  // --- CONFIGURATION VUES ---
  const views = useMemo(
    () => [
      { id: 'summary', name: 'Résumé Ventes', icon: 'stats-chart', color: '#FFFFFF' },
      { id: 'distribution', name: 'Répartition', icon: 'pie-chart', color: '#FF9F0A' },
      { id: 'all_curves', name: 'Évolution', icon: 'pulse', color: '#BF5AF2' },
      { id: 'calendar_view', name: 'Activité', icon: 'calendar', color: '#FFD60A' },
    ],
    []
  );

  const CATEGORIES = [
    { id: 'all', label: 'Tout', icon: LayoutGrid, color: '#FFFFFF' },
    { id: 'clothing', label: 'Textile', icon: Shirt, color: '#AF52DE' },
    { id: 'supplements', label: 'Nutrition', icon: Zap, color: '#32ADE6' },
    { id: 'equipment', label: 'Équipement', icon: Dumbbell, color: '#FF375F' },
    { id: 'accessories', label: 'Access.', icon: Watch, color: '#FF9F0A' },
    { id: 'other', label: 'Autre', icon: Package, color: '#34C759' },
  ];

  const currentViewObj = views.find((v) => v.id === currentView) || views[0];
  const nextView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) + 1) % views.length].id
    );
  const previousView = () =>
    setCurrentView(
      views[(views.findIndex((v) => v.id === currentViewObj.id) - 1 + views.length) % views.length]
        .id
    );

  // --- FILTRAGE ---
  const filteredTrackers = useMemo(() => {
    if (activeCategory === 'all') return trackers;
    return trackers.filter((t) => t.category === activeCategory || t.type === activeCategory);
  }, [trackers, activeCategory]);

  // --- DATA CALCULATIONS ---
  const data = useMemo(() => {
    const stats = {
      dailyActivity: new Map(),
      maxDailyValue: 0,
    };

    const activeStats = { revenue: 0, orders: 0, qtySold: 0, currentStock: 0 };
    const distribution = {};
    let totalRevenue = 0;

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
      stats.dailyActivity.set(d.toDateString(), { total: 0, types: {} });
    }

    // Calculs pour les stats actives
    filteredTrackers.forEach((t, index) => {
      let type = t.category || t.type;

      const val = Number(t.currentValue) || 0;
      const qty = Number(t.quantitySold) || 0;
      const stock = Number(t.currentStock) || 0;
      const orders = t.entries ? t.entries.length : 0;

      activeStats.revenue += val;
      activeStats.orders += orders;
      activeStats.qtySold += qty;
      activeStats.currentStock += stock;
      totalRevenue += val;

      // Pie Chart
      let key = activeCategory === 'all' ? t.category || 'other' : t.name || 'Inconnu';
      if (activeCategory === 'all') {
        if (key === 'clothing') key = 'Textile';
        else if (key === 'supplements') key = 'Nutrition';
        else if (key === 'equipment') key = 'Équipement';
        else if (key === 'accessories' || key === 'accessory') key = 'Accessoires';
      }

      if (!distribution[key]) {
        let catColor = colors[index % colors.length];
        if (activeCategory === 'all') {
          const foundCat = CATEGORIES.find((c) => c.label === key || c.id === t.category);
          if (foundCat) catColor = foundCat.color;
        }
        distribution[key] = { val: 0, name: key, color: catColor };
      }
      distribution[key].val += val;
    });

    // Calculs pour le calendrier (sur TOUS les trackers)
    trackers.forEach((t) => {
      let type = t.category || t.type;
      if (type === 'merch') type = 'clothing';

      if (t.entries) {
        t.entries.forEach((e) => {
          const eDate = new Date(e.date);
          eDate.setHours(0, 0, 0, 0);
          const dateKey = eDate.toDateString();
          const entryValue = Number(e.value) || 0;
          if (stats.dailyActivity.has(dateKey)) {
            const currentDay = stats.dailyActivity.get(dateKey);
            currentDay.total += Math.abs(entryValue);
            currentDay.types[type] = (currentDay.types[type] || 0) + Math.abs(entryValue);
            stats.dailyActivity.set(dateKey, currentDay);
            stats.maxDailyValue = Math.max(stats.maxDailyValue, currentDay.total);
          }
        });
      }
    });

    return { stats, activeStats, distribution, totalRevenue };
  }, [trackers, selectedDate, activeCategory, filteredTrackers]);

  // --- CURVES ---
  const curvesData = useMemo(() => {
    const date = new Date(selectedDate);
    let buckets = [];
    const locale = 'fr-FR';

    // GESTION TEMPORELLE CORRECTE (Aligné avec les autres dashboards)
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
      // Logique semaine: du Lundi au Dimanche autour de la date sélectionnée
      const day = date.getDay() || 7;
      const startOfWeek = new Date(date);
      startOfWeek.setDate(date.getDate() - day + 1); // Lundi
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
    } else {
      // Fallback default (7 jours)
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
    }

    const datasets = {
      clothing: buckets.map((b) => ({ ...b, value: 0 })),
      supplements: buckets.map((b) => ({ ...b, value: 0 })),
      equipment: buckets.map((b) => ({ ...b, value: 0 })),
      accessories: buckets.map((b) => ({ ...b, value: 0 })),
    };

    trackers.forEach((t) => {
      let type = t.category || t.type;
      if (type === 'merch') type = 'clothing';
      if (!['clothing', 'supplements', 'accessories', 'equipment'].includes(type)) return;

      t.entries?.forEach((e) => {
        const eDate = new Date(e.date);
        const entryValue = Number(e.value) || 0;

        // Recherche du bucket correspondant
        const bucketIndex = datasets[type].findIndex((b) => {
          if (viewMode.includes('year'))
            return (
              b.date.getMonth() === eDate.getMonth() && b.date.getFullYear() === eDate.getFullYear()
            );
          return b.date.toDateString() === eDate.toDateString();
        });

        if (bucketIndex !== -1) datasets[type][bucketIndex].value += entryValue;
      });
    });

    const allValues = [
      ...datasets.clothing.map((d) => d.value),
      ...datasets.supplements.map((d) => d.value),
      ...datasets.equipment.map((d) => d.value),
      ...datasets.accessories.map((d) => d.value),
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
      clothing: toPoints(datasets.clothing),
      supplements: toPoints(datasets.supplements),
      equipment: toPoints(datasets.equipment),
      accessories: toPoints(datasets.accessories),
      buckets: datasets.clothing,
    };
  }, [trackers, viewMode, selectedDate]);

  // --- RENDERERS ---

  // 1. VUE RESUME
  const renderSummary = () => {
    const { activeStats } = data;
    const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory);
    const activeColor = activeCatObj?.color || '#FFFFFF';
    const avgBasket =
      activeStats.orders > 0 ? (activeStats.revenue / activeStats.orders).toFixed(1) : '0';

    return (
      <View style={styles.card}>
        <View style={styles.balanceContainer}>
          <Text style={styles.balanceLabel}>CA {activeCatObj.label.toUpperCase()}</Text>
          <Text style={[styles.balanceValue, { color: activeColor }]}>{activeStats.revenue} €</Text>
        </View>
        <View style={styles.gridStats}>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <ShoppingCart size={14} color={activeColor} />
              <Text style={styles.statLabelMini}>Commandes</Text>
            </View>
            <Text style={styles.statText}>{activeStats.orders}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Tag size={14} color={activeColor} />
              <Text style={styles.statLabelMini}>Art. Vendus</Text>
            </View>
            <Text style={styles.statText}>{activeStats.qtySold}</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <Archive size={14} color="rgba(255,255,255,0.5)" />
              <Text style={styles.statLabelMini}>En Stock</Text>
            </View>
            <Text style={[styles.statText, { color: 'rgba(255,255,255,0.7)' }]}>
              {activeStats.currentStock}
            </Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.iconRow}>
              <CreditCard size={14} color={activeColor} />
              <Text style={styles.statLabelMini}>Panier Moy.</Text>
            </View>
            <Text style={styles.statText}>{avgBasket}€</Text>
          </View>
        </View>
      </View>
    );
  };

  // 2. VUE PIE CHART (Donut)
  const renderDonut = (itemsObj, total) => {
    if (!total || isNaN(total) || total <= 0)
      return (
        <View style={styles.emptyChart}>
          <Text style={styles.emptyText}>Aucune vente</Text>
        </View>
      );
    const itemsArray = Object.values(itemsObj).sort((a, b) => b.val - a.val);
    let currentAngle = 0;

    return (
      <View style={styles.card}>
        <View style={styles.chartRow}>
          <View style={[styles.chartContainer, { width: CHART_SIZE, height: CHART_SIZE }]}>
            <Svg width={CHART_SIZE} height={CHART_SIZE}>
              <G rotation={0} origin={`${CENTER}, ${CENTER}`}>
                {itemsArray.map((item, index) => {
                  const val = Number(item.val) || 0;
                  const pct = val / total;
                  if (isNaN(pct) || pct <= 0) return null;
                  const sweep = pct * 360;
                  // Pour éviter les artefacts graphiques sur les toutes petites valeurs
                  if (sweep < 0.5) return null;

                  const path = drawArc(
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
              {/* Inner Circle pour propreté */}
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS - STROKE_WIDTH / 2 - 5}
                fill="transparent"
              />
            </Svg>
            <View style={styles.donutCenter}>
              <Text style={styles.donutValue}>{total}€</Text>
              <Text style={styles.donutLabel}>Ventes</Text>
            </View>
          </View>
          <View style={styles.legend}>
            {itemsArray.slice(0, 5).map((item, index) => (
              <View key={index} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.legendVal}>{item.val}€</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  // 3. VUE COURBES AVEC FILTRE ACTIF
  const renderMultiCurves = () => {
    const { clothing, supplements, accessories, equipment, buckets } = curvesData;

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

    // MAPPING DES COURBES SELON LE FILTRE
    const allCurvesMap = [
      { id: 'clothing', data: clothing, color: '#AF52DE', label: 'Textile' },
      { id: 'supplements', data: supplements, color: '#32ADE6', label: 'Nutri' },
      { id: 'equipment', data: equipment, color: '#FF375F', label: 'Équip.' },
      { id: 'accessories', data: accessories, color: '#FF9F0A', label: 'Acc.' },
    ];

    // Filtrer les courbes à afficher
    const visibleCurves =
      activeCategory === 'all' ? allCurvesMap : allCurvesMap.filter((c) => c.id === activeCategory);

    if (visibleCurves.length === 0 && activeCategory !== 'other')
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

  // 4. VUE CALENDRIER
  const renderCalendarHeatmap = () => {
    const { dailyActivity, maxDailyValue } = data.stats;
    const daysArray = Array.from(dailyActivity.keys()).sort((a, b) => new Date(a) - new Date(b));

    const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory);
    const calendarColor = activeCatObj?.color || '#FFD60A';
    const rgbColor = hexToRgb(calendarColor);

    const filteredHeatmap = daysArray
      .map((dateKey) => {
        const dayData = dailyActivity.get(dateKey);
        let value = 0;
        if (dayData) {
          if (activeCategory === 'all') value = dayData.total;
          else value = dayData.types[activeCategory] || 0;
        }
        const normalizedValue = maxDailyValue > 0 ? value / maxDailyValue : 0;
        let opacity = value > 0 ? 0.2 + normalizedValue * 0.8 : 0.1;
        return { opacity: opacity };
      })
      .slice(-30);

    return (
      <View style={styles.card}>
        <View style={styles.calendarContainer}>
          <Text style={[styles.chartTitle, { color: calendarColor }]}>
            Activité 30J ({activeCategory === 'all' ? 'Total' : activeCatObj?.label})
          </Text>
          <View style={styles.grid}>
            {filteredHeatmap.map((day, i) => (
              <View
                key={i}
                style={[styles.cell, { backgroundColor: `rgba(${rgbColor}, ${day.opacity})` }]}
              />
            ))}
          </View>
        </View>
      </View>
    );
  };

  const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory);
  const activeColor = activeCatObj?.color || '#FFFFFF';

  const renderContent = () => {
    const safeViewId = currentViewObj.id;
    if (safeViewId === 'summary') return renderSummary();
    if (safeViewId === 'distribution') return renderDonut(data.distribution, data.totalRevenue);
    if (safeViewId === 'all_curves') return renderMultiCurves();
    if (safeViewId === 'calendar_view') return renderCalendarHeatmap();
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

      {/* CHIPS DU HAUT AVEC LE BON DESIGN */}
      <View style={{ marginBottom: 15, height: 40, alignItems: 'center' }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 10 }}
        >
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            const activeBg = isActive
              ? `rgba(${hexToRgb(cat.color)}, 0.15)`
              : 'rgba(255,255,255,0.05)';
            const borderColor = isActive ? cat.color : 'transparent';
            const textColor = isActive ? cat.color : 'rgba(255,255,255,0.6)';

            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryChip,
                  { backgroundColor: activeBg, borderColor: borderColor, borderWidth: 1 },
                ]}
                onPress={() => setActiveCategory(cat.id)}
              >
                <Icon size={14} color={textColor} />
                <Text
                  style={[
                    styles.categoryChipText,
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
  content: { minHeight: 150, justifyContent: 'center' },
  card: { gap: 12 },

  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  categoryChipText: { fontSize: 12 },

  calendarContainer: { width: '100%', alignItems: 'center', paddingHorizontal: 4 },
  chartTitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginBottom: 10,
    marginTop: 5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 220,
    gap: 4,
    justifyContent: 'center',
    marginTop: 5,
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
  separator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 10,
    width: '100%',
  },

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
});
