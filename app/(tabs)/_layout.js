import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { LayoutDashboard, Dumbbell, Compass, BarChart2, Settings } from 'lucide-react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#121212',
          borderTopWidth: 0,
          height: Platform.OS === 'ios' ? 85 : 60,
          paddingBottom: Platform.OS === 'ios' ? 30 : 10,
          paddingTop: 10,
          elevation: 0,
        },
        tabBarActiveTintColor: '#34C759',
        tabBarInactiveTintColor: 'rgba(255,255,255,0.4)',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginTop: 5,
        },
      }}
    >
      {/* 1. Découvrir (Tout à gauche) */}
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Découvrir',
          tabBarIcon: ({ color }) => <Compass color={color} size={24} />,
        }}
      />

      {/* 2. Mes salles */}
      <Tabs.Screen
        name="gyms"
        options={{
          title: 'Mes salles',
          tabBarIcon: ({ color }) => <Dumbbell color={color} size={24} />,
        }}
      />

      {/* 3. Ma journée (Au milieu - Accueil) */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ma journée',
          tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={24} />,
        }}
      />

      {/* 4. Stats */}
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color }) => <BarChart2 color={color} size={24} />,
        }}
      />

      {/* 5. Réglages */}
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Réglages',
          tabBarIcon: ({ color }) => <Settings color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}
