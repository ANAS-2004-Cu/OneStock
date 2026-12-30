import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { getDashboard, repairData } from '@/services/admin';
import { signOutUser } from '@/services/firebase/auth';
import { askConfirm, showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES } from '@/utils/shop';
import { Button, Card, IconName, SkeletonList, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useLoader } from '@/hooks/useLoader';
import { useColors, useLayout } from '@/theme';

export default function Dashboard() {
  const c = useColors();
  const { wide } = useLayout();
  const user = useUserStore((state) => state.user);
  const [repairing, setRepairing] = useState(false);
  const { data, loading, reload } = useLoader(getDashboard);

  const lowStock = data?.lowStock ?? [];
  const stats: { label: string; value: string | number; icon: IconName; color: string }[] = [
    { label: 'Delivered revenue', value: formatMoney(data?.revenue), icon: 'cash-outline', color: c.success },
    { label: 'Orders', value: data?.orders ?? 0, icon: 'receipt-outline', color: c.primary },
    { label: 'Products', value: data?.products ?? 0, icon: 'pricetags-outline', color: c.accent },
    { label: 'Users', value: data?.users ?? 0, icon: 'people-outline', color: c.primary },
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
      message: 'Rebuild search, price-sorting and order total fields? This reads every document, so run it only once.',
      onConfirm: async () => {
        setRepairing(true);
        try {
          const result = await repairData();
          showToast(`Updated ${result.products} products, ${result.users} users and ${result.orders} orders`);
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
      {loading && !data ? <SkeletonList count={4} /> : (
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
                const count = data?.byStatus[status] ?? 0;
                return (
                  <View key={status} style={{ paddingVertical: 6, gap: 4 }}>
                    <View style={styles.line}>
                      <Txt size={13} weight="600">{ORDER_STATUS_META[status].label}</Txt>
                      <Txt size={13} weight="800">{count}</Txt>
                    </View>
                    <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
                      <View style={[styles.fill, { width: `${data?.orders ? (count / data.orders) * 100 : 0}%`, backgroundColor: ORDER_STATUS_META[status].color }]} />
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
                  <Txt weight="800" color={c.danger}>{product.stock} left</Txt>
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
