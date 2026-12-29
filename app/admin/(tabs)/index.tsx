import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { listOrders, listProducts, listUsers, repairData } from '../../../Backend/Firebase/AdminAPI';
import { signOutUser } from '../../../Backend/Firebase/DBAPI';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES, stockOf } from '../../../Backend/utils/shop';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { Button, Card, confirmAction, screen, useAdminTheme, useLoader, useToast } from '../../../Components/AdminComponents/ui';
import MiniAlert from '../../../Components/GeneralComponents/MiniAlert';

const LOW_STOCK = 5;

export default function Dashboard() {
  const theme = useAdminTheme();
  const router = useRouter();
  const user = useUserStore((state) => state.user);
  const { toast, show, hide } = useToast();
  const [repairing, setRepairing] = useState(false);
  const { data, loading, reload } = useLoader(
    async () => {
      const [orders, products, users] = await Promise.all([listOrders(), listProducts(), listUsers()]);
      return { orders, products, users };
    },
    (message) => show(message, 'error'),
  );

  const orders = data?.orders ?? [];
  const products = data?.products ?? [];
  const lowStock = products.filter((p) => stockOf(p.stockQuantity) <= LOW_STOCK);
  const revenue = orders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);
  const stats = [
    { label: 'Delivered revenue', value: formatMoney(revenue) },
    { label: 'Orders', value: orders.length },
    { label: 'Products', value: products.length },
    { label: 'Users', value: data?.users.length ?? 0 },
  ];

  const logout = async () => {
    const result = await signOutUser();
    if (!result.success) return show(result.error || 'Failed to sign out', 'error');
    await AsyncStorage.removeItem('LoginID');
    useUserStore.getState().logout();
    router.replace('/Home');
  };

  const runRepair = () =>
    confirmAction('Repair data', 'Rebuild search and price-sorting fields for all products?', async () => {
      setRepairing(true);
      try {
        const result = await repairData();
        show(`Updated ${result.products} products and ${result.usernames} usernames`);
      } catch (error: any) {
        show(error?.message || 'Repair failed', 'error');
      } finally {
        setRepairing(false);
      }
    });

  return (
    <View style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <Text style={[screen.title, { color: theme.text }]}>Dashboard</Text>
      <ScrollView contentContainerStyle={screen.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <Text style={{ color: theme.muted, marginBottom: 12 }}>Welcome, {user?.username || user?.email}</Text>

        <View style={[screen.wrap, { justifyContent: 'space-between' }]}>
          {stats.map((stat) => (
            <Card key={stat.label} theme={theme} style={{ width: '48.5%' }}>
              <Text style={{ color: theme.muted, fontSize: 12 }}>{stat.label}</Text>
              <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{stat.value}</Text>
            </Card>
          ))}
        </View>

        <Card theme={theme}>
          <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>Orders by status</Text>
          {ORDER_STATUSES.map((status) => (
            <View key={status} style={[screen.row, { justifyContent: 'space-between', paddingVertical: 3 }]}>
              <Text style={{ color: ORDER_STATUS_META[status].color, fontWeight: '600' }}>{ORDER_STATUS_META[status].label}</Text>
              <Text style={{ color: theme.text }}>{orders.filter((o) => o.status === status).length}</Text>
            </View>
          ))}
        </Card>

        <Card theme={theme}>
          <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>Low stock ({lowStock.length})</Text>
          {lowStock.length === 0 && <Text style={{ color: theme.muted }}>Everything is well stocked.</Text>}
          {lowStock.map((product) => (
            <TouchableOpacity
              key={product.id}
              onPress={() => router.push({ pathname: '/admin/product-form', params: { id: product.id } })}
              style={[screen.row, { justifyContent: 'space-between', paddingVertical: 5 }]}
            >
              <Text style={{ color: theme.text, flex: 1 }} numberOfLines={1}>{product.name}</Text>
              <Text style={{ color: theme.danger, fontWeight: '700' }}>{stockOf(product.stockQuantity)} left</Text>
            </TouchableOpacity>
          ))}
        </Card>

        <Button theme={theme} title="Browse the store" icon="storefront-outline" variant="outline" onPress={() => router.replace('/Home')} style={{ marginBottom: 10 }} />
        <Button theme={theme} title="Repair data" icon="construct-outline" variant="outline" busy={repairing} onPress={runRepair} style={{ marginBottom: 10 }} />
        <Button theme={theme} title="Sign out" icon="log-out-outline" variant="danger" onPress={logout} />
      </ScrollView>
    </View>
  );
}
