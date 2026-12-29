import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors, useLayout } from '@/theme';

const tabs = [
  { name: 'index', title: 'Dashboard', icon: 'speedometer' },
  { name: 'products', title: 'Products', icon: 'pricetags' },
  { name: 'orders', title: 'Orders', icon: 'receipt' },
  { name: 'coupons', title: 'Coupons', icon: 'gift' },
  { name: 'users', title: 'Users', icon: 'people' },
  { name: 'store', title: 'Store', icon: 'storefront' },
] as const;

/** Sidebar on wide screens, bottom tabs on phones. */
export default function AdminTabs() {
  const c = useColors();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarLabelPosition: wide ? 'beside-icon' : 'below-icon',
        tabBarActiveTintColor: c.primary,
        tabBarActiveBackgroundColor: wide ? c.primarySoft : undefined,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: wide
          ? { backgroundColor: c.surface, borderRightColor: c.border, borderRightWidth: 1, width: 220, paddingTop: 20 }
          : { backgroundColor: c.surface, borderTopColor: c.border, height: 62 + insets.bottom, paddingTop: 6 },
        tabBarItemStyle: wide ? { borderRadius: 10, marginHorizontal: 10, marginVertical: 3, height: 46, justifyContent: 'flex-start' } : undefined,
        tabBarLabelStyle: { fontSize: wide ? 14 : 11, fontWeight: '700' },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.title, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? tab.icon : `${tab.icon}-outline`} size={22} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}
