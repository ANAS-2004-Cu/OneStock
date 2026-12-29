import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useAdminTheme } from '../../../Components/AdminComponents/ui';

const tabs = [
  { name: 'index', title: 'Dashboard', icon: 'speedometer-outline' },
  { name: 'products', title: 'Products', icon: 'pricetags-outline' },
  { name: 'orders', title: 'Orders', icon: 'receipt-outline' },
  { name: 'users', title: 'Users', icon: 'people-outline' },
  { name: 'store', title: 'Store', icon: 'storefront-outline' },
] as const;

export default function AdminTabs() {
  const theme = useAdminTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border, height: 70, paddingBottom: 10 },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.title, tabBarIcon: ({ color }) => <Ionicons name={tab.icon} size={23} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}
