import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { useColors, useLayout } from '@/theme';
import { useAppStore } from '@/store/app';

const tabs = [
  { name: 'Home', title: 'Home', icon: 'home' },
  { name: 'Products', title: 'Products', icon: 'grid' },
  { name: 'ChatBot', title: 'Support', icon: 'chatbubble-ellipses' },
  { name: 'Profile', title: 'Account', icon: 'person' },
] as const;

export default function TabLayout() {
  const c = useColors();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  useAppStore((state) => state.lang);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        // Wide screens navigate from the top bar (see Screen).
        tabBarStyle: wide
          ? { display: 'none' }
          : { backgroundColor: c.surface, borderTopColor: c.border, height: 62 + insets.bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? tab.icon : `${tab.icon}-outline`} size={23} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
