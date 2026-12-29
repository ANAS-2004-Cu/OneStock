import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { listOrders, listProducts, listUsers, repairData } from '../../../Backend/Firebase/AdminAPI';
import { signOutUser } from '../../../Backend/Firebase/DBAPI';
import { askConfirm, showToast } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES, stockOf } from '../../../Backend/utils/shop';
import { Button, Card, IconName, Loader, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { useLoader } from '../../../Components/ui/useLoader';
import { useColors, useLayout } from '../../../Theme/theme';

const LOW_STOCK = 5;

export default function Dashboard() {
  const c = useColors();
  const { wide } = useLayout();
  const user = useUserStore((state) => state.user);
  const [repairing, setRepairing] = useState(false);
  const { data, loading, reload } = useLoader(async () => {
    const [orders, products, users] = await Promise.all([listOrders(), listProducts(), listUsers()]);
    return { orders, products, users };
  });

  const orders = data?.orders ?? [];
  const products = data?.products ?? [];
  const lowStock = products.filter((p) => stockOf(p.stockQuantity) <= LOW_STOCK);
  const revenue = orders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);
  const stats: { label: string; value: string | number; icon: IconName; color: string }[] = [
    { label: 'Delivered revenue', value: formatMoney(revenue), icon: 'cash-outline', color: c.success },
    { label: 'Orders', value: orders.length, icon: 'receipt-outline', color: c.primary },
    { label: 'Products', value: products.length, icon: 'pricetags-outline', color: c.accent },
    { label: 'Users', value: data?.users.length ?? 0, icon: 'people-outline', color: c.primary },
  ];

  const logout = async () => {
    const result: any = await signOutUser();
    if (!result.success) return showToast(result.error || 'Failed to sign out', 'error');
    await AsyncStorage.removeItem('LoginID');
    useUserStore.getState().logout();
    router.replace('/Home');
  };

  const runRepair = () =>
    askConfirm({
      title: 'Repair data',
      message: 'Rebuild search and price-sorting fields for all products?',
      onConfirm: async () => {
        setRepairing(true);
        try {
          const result = await repairData();
          showToast(`Updated ${result.products} products and ${result.usernames} usernames`);
        } catch (error: any) {
          showToast(error?.message || 'Repair failed', 'error');
        } finally {
          setRepairing(false);
        }
      },
    });

  return (
    <Screen title="Dashboard" nav={false} width={1000} onRefresh={reload}>
      <Txt muted style={{ marginBottom: 14 }}>Welcome, {user?.username || user?.email}</Txt>
      {loading && !data ? <Loader /> : (
        <>
          <View style={styles.stats}>
            {stats.map((stat) => (
              <Card key={stat.label} style={[styles.stat, { flexBasis: wide ? '22%' : '46%' }]}>
                <Ionicons name={stat.icon} size={22} color={stat.color} />
                <Txt size={wide ? 22 : 19} weight="800">{stat.value}</Txt>
                <Txt muted size={12}>{stat.label}</Txt>
              </Card>
            ))}
          </View>

          <View style={[styles.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <Card style={wide && { flex: 1 }}>
              <Txt weight="800" size={16} style={{ marginBottom: 8 }}>Orders by status</Txt>
              {ORDER_STATUSES.map((status) => {
                const count = orders.filter((o) => o.status === status).length;
                return (
                  <View key={status} style={{ paddingVertical: 6, gap: 4 }}>
                    <View style={styles.line}>
                      <Txt size={13} weight="600">{ORDER_STATUS_META[status].label}</Txt>
                      <Txt size={13} weight="800">{count}</Txt>
                    </View>
                    <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
                      <View style={[styles.fill, { width: `${orders.length ? (count / orders.length) * 100 : 0}%`, backgroundColor: ORDER_STATUS_META[status].color }]} />
                    </View>
                  </View>
                );
              })}
            </Card>

            <Card style={wide && { flex: 1 }}>
              <Txt weight="800" size={16} style={{ marginBottom: 8 }}>Low stock ({lowStock.length})</Txt>
              {lowStock.length === 0 && <Txt muted>Everything is well stocked.</Txt>}
              {lowStock.map((product) => (
                <TouchableOpacity key={product.id} style={[styles.line, { paddingVertical: 8 }]} onPress={() => router.push({ pathname: '/admin/product-form', params: { id: product.id } })}>
                  <Txt lines={1} style={{ flex: 1 }}>{product.name}</Txt>
                  <Txt weight="800" color={c.danger}>{stockOf(product.stockQuantity)} left</Txt>
                </TouchableOpacity>
              ))}
            </Card>
          </View>

          <View style={styles.actions}>
            <Button title="Browse the store" icon="storefront-outline" variant="outline" onPress={() => router.replace('/Home')} />
            <Button title="Repair data" icon="construct-outline" variant="outline" busy={repairing} onPress={runRepair} />
            <Button title="Sign out" icon="log-out-outline" variant="danger" onPress={logout} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 14 },
  stat: { flexGrow: 1, gap: 4 },
  columns: { gap: 14 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
});
