import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { LayoutDashboard, Users, Megaphone, BarChart3, Settings } from 'lucide-react-native';

export default function GymTabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#121212',
          borderTopWidth: 0,
          height: Platform.OS === 'ios' ? 88 : 65,
          paddingBottom: Platform.OS === 'ios' ? 30 : 12,
          paddingTop: 10,
          elevation: 0,
          borderTopColor: 'transparent',
        },
        tabBarActiveTintColor: '#34C759',
        tabBarInactiveTintColor: 'rgba(255,255,255,0.3)',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
      }}
    >
      {/* 1. FEED (Tout à gauche) */}
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color }) => <Megaphone color={color} size={24} />,
        }}
      />

      {/* 2. ÉLÈVES (Entre Feed et Dashboard) */}
      <Tabs.Screen
        name="students"
        options={{
          title: 'Élèves',
          tabBarIcon: ({ color }) => <Users color={color} size={24} />,
        }}
      />

      {/* 3. DASHBOARD (Au milieu - index.js) */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={24} />,
        }}
      />

      {/* 4. STATS */}
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color }) => <BarChart3 color={color} size={24} />,
        }}
      />

      {/* 5. RÉGLAGES (Tout à droite) */}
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
