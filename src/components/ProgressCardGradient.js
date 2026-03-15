import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

export default function ProgressCardGradient({ title, subtitle, value = 0, dark }) {
  const clamped = Math.max(0, Math.min(1, value));

  // Logique de couleur adaptée à SportSpot
  const getGradientColors = (progress) => {
    if (progress < 0.3) return ['#FF453A', '#FF9F0A']; // Rouge -> Orange
    if (progress < 0.7) return ['#FF9F0A', '#34C759']; // Orange -> Vert SportSpot
    return ['#34C759', '#30D158']; // Vert -> Vert clair
  };

  return (
    <View style={[styles.card, dark && styles.darkCard]}>
      {/* Ligne du haut */}
      <View style={styles.topRow}>
        <Text style={[styles.title, dark && styles.darkText]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.percent, dark && styles.darkText]}>{Math.round(clamped * 100)}%</Text>
      </View>

      {/* Barre de progression */}
      <View style={styles.barContainer}>
        <View style={[styles.barBg, dark && styles.barBgDark]}>
          <LinearGradient
            colors={getGradientColors(clamped)}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.barFill, { width: `${clamped * 100}%` }]}
          />
        </View>
      </View>

      {/* Sous-titre */}
      <Text style={[styles.subtitle, dark && styles.darkSubtext]} numberOfLines={1}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16, // Arrondi plus moderne
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    minHeight: 100,
    justifyContent: 'space-between',
  },
  darkCard: {
    backgroundColor: '#1C1C1E',
    borderColor: 'rgba(255,255,255,0.08)', // Bordure subtile
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D1D1F',
    flex: 1,
    marginRight: 8,
  },
  percent: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1D1D1F',
  },
  barContainer: {
    width: '100%',
    marginBottom: 8,
  },
  barBg: {
    height: 6,
    backgroundColor: '#F2F2F7',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barBgDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  subtitle: {
    fontSize: 13,
    color: '#86868B',
    fontWeight: '500',
  },
  darkText: {
    color: '#FFFFFF',
  },
  darkSubtext: {
    color: 'rgba(255,255,255,0.5)',
  },
});
