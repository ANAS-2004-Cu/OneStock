import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { fetchUserOrders } from '../../../Backend/Firebase/DBAPI';
import { showToast } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { formatMoney, normalizeStatus, ORDER_STATUS_META, toDate } from '../../../Backend/utils/shop';
import { Badge, Card, Empty, IconName, Loader, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors } from '../../../Theme/theme';

export default function Orders() {
  const c = useColors();
  const userId = useUserStore((state) => state.user?.uid);
  const [orders, setOrders] = useState<any[] | null>(null);

  const load = useCallback(async () => {
    if (!userId) return setOrders([]);
    const response: any = await fetchUserOrders(userId);
    if (!response.success) showToast(response.error || 'Failed to load your orders', 'error');
    const list = (response.orders ?? []) as any[];
    setOrders([...list].sort((a, b) => (toDate(b.createdAt)?.getTime() ?? 0) - (toDate(a.createdAt)?.getTime() ?? 0)));
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const spent = (orders ?? []).filter((o) => normalizeStatus(o.status) !== 'cancelled').reduce((sum, o) => sum + Number(o.total ?? o.orderTotal ?? 0), 0);

  return (
    <Screen title="My orders" back width={760} onRefresh={load}>
      {orders === null ? <Loader /> : orders.length === 0 ? (
        <Empty icon="receipt-outline" title="No orders yet" action="Start shopping" onAction={() => router.replace('/Home')} />
      ) : (
        <>
          <Txt muted style={{ marginBottom: 10 }}>{orders.length} {orders.length === 1 ? 'order' : 'orders'} · {formatMoney(spent)} spent</Txt>
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[normalizeStatus(order.status)];
            const products: any[] = order.OrderedProducts ?? [];
            return (
              <TouchableOpacity key={order.id} onPress={() => router.push({ pathname: '/OrderSummary', params: { id: order.id } })}>
                <Card style={styles.order}>
                  <View style={styles.row}>
                    <View style={{ gap: 2 }}>
                      <Txt weight="800">{toDate(order.createdAt)?.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) ?? 'Date not available'}</Txt>
                      <Txt muted size={12}>#{String(order.id).slice(0, 8)}</Txt>
                    </View>
                    <Badge label={meta.label} color={meta.color} icon={meta.icon as IconName} />
                  </View>
                  <View style={styles.thumbs}>
                    {products.slice(0, 5).map((product, index) => (
                      <View key={index} style={styles.thumb}>
                        {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" />
                          : <Ionicons name="image-outline" size={20} color="#B4BECB" />}
                      </View>
                    ))}
                  </View>
                  <View style={[styles.row, styles.total, { borderTopColor: c.border }]}>
                    <Txt muted>{products.length} {products.length === 1 ? 'product' : 'products'}</Txt>
                    <Txt weight="800" size={16}>{formatMoney(order.total ?? order.orderTotal)}</Txt>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  order: { marginBottom: 12, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  thumbs: { flexDirection: 'row', gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 4, borderWidth: 1, borderColor: '#E3E7ED' },
  image: { width: '100%', height: '100%' },
  total: { borderTopWidth: 1, paddingTop: 10 },
});
