import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { fetchUserOrders } from '@/services/firebase/orders';
import { apiPost } from '@/services/server';
import { askConfirm, showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { formatMoney, normalizeStatus, ORDER_STATUS_META, ORDER_STATUSES, toDate } from '@/utils/shop';
import { Badge, Button, Card, Empty, IconName, Loader, Row, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors } from '@/theme';

const lastFour = (value: unknown) => String(value ?? '').replace(/\D/g, '').slice(-4);

const paymentLabel = (order: any) => {
  const details = order.paymentDetails ?? {};
  const method = String(order.paymentMethod ?? '').toUpperCase();
  if (method === 'TRANSFER') return order.paymentStatus === 'paid' ? 'Transfer (received)' : 'Transfer (being checked)';
  if (method === 'CARD') return `Bank card${details.cardLast4 ? ` ****${details.cardLast4}` : ''}`;
  if (method === 'WALLET') return `Mobile wallet${details.walletnumber ? ` ****${lastFour(details.walletnumber)}` : ''}`;
  return method === 'CASH' ? 'Cash on delivery' : order.paymentMethod || 'Not provided';
};

export default function OrderSummary() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const userId = useUserStore((state) => state.user?.uid);
  const [order, setOrder] = useState<any>(undefined);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const response: any = userId ? await fetchUserOrders(userId) : null;
      if (active) setOrder(response?.orders?.find((o: any) => o.id === id) ?? null);
    })();
    return () => {
      active = false;
    };
  }, [id, userId]);

  const cancel = () =>
    askConfirm({
      title: 'Cancel this order?',
      confirmText: 'Cancel order',
      cancelText: 'Keep it',
      danger: true,
      onConfirm: async () => {
        setCancelling(true);
        try {
          await apiPost('/orders/cancel', { orderId: order.id });
          setOrder({ ...order, status: 'cancelled' });
          showToast('Order cancelled');
        } catch (error: any) {
          showToast(error?.message || 'Could not cancel the order', 'error');
        } finally {
          setCancelling(false);
        }
      },
    });

  if (!order) {
    return (
      <Screen title="Order" back width={760}>
        {order === undefined ? <Loader /> : <Empty icon="receipt-outline" title="Order not found" action="My orders" onAction={() => router.replace('/Orders')} />}
      </Screen>
    );
  }

  const status = normalizeStatus(order.status);
  const meta = ORDER_STATUS_META[status];
  const steps = ORDER_STATUSES.filter((s) => s !== 'cancelled');
  const reached = steps.indexOf(status as any);
  const address = order.addressSnapshot ?? {};

  return (
    <Screen title="Order details" back width={760}>
      <Card style={styles.card}>
        <View style={styles.head}>
          <View>
            <Txt weight="800">#{String(order.id).slice(0, 8)}</Txt>
            <Txt muted size={13}>{toDate(order.createdAt)?.toLocaleString() ?? ''}</Txt>
          </View>
          <Badge label={meta.label} color={meta.color} icon={meta.icon as IconName} />
        </View>
        {status !== 'cancelled' && (
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View key={step} style={styles.step}>
                <View style={[styles.bar, { backgroundColor: index <= reached ? c.primary : c.border }]} />
                <Txt size={11} weight={index === reached ? '800' : '400'} muted={index > reached}>{ORDER_STATUS_META[step].label}</Txt>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card style={styles.card}>
        <Txt weight="800" size={16} style={{ marginBottom: 8 }}>Items</Txt>
        {(order.OrderedProducts ?? []).map((product: any, index: number) => (
          <TouchableOpacity
            key={index}
            style={[styles.item, index > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
            onPress={() => product.productId && router.push({ pathname: '/SinglePage', params: { productId: product.productId } })}
          >
            <View style={styles.thumb}>
              {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="700" lines={2}>{product.name}</Txt>
              <Txt muted size={13}>{product.quantity} × {formatMoney(product.finalPrice ?? product.price)}</Txt>
            </View>
            <Txt weight="800">{formatMoney(product.totalItemPrice)}</Txt>
          </TouchableOpacity>
        ))}
      </Card>

      <Card style={styles.card}>
        <Txt weight="800" size={16} style={{ marginBottom: 6 }}>Payment</Txt>
        <Row label="Method" value={paymentLabel(order)} />
        <Row label="Subtotal" value={formatMoney(order.subtotal ?? order.orderTotal)} />
        <Row label="Shipping" value={formatMoney(order.shippingFee)} />
        {order.discount ? <Row label={`Coupon ${order.couponCode}`} value={`- ${formatMoney(order.discount)}`} color={c.success} /> : null}
        <Row label="Total" value={formatMoney(order.total ?? order.orderTotal)} strong color={c.primary} />
      </Card>

      <Card style={styles.card}>
        <Txt weight="800" size={16} style={{ marginBottom: 6 }}>Delivery address</Txt>
        <Txt weight="700">{address.FullName}</Txt>
        <Txt muted>{address.Street}</Txt>
        <Txt muted>{[address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
        <Txt muted>{address.Phone}</Txt>
      </Card>

      {status === 'pending' ? <Button variant="danger" icon="close-circle-outline" title="Cancel order" busy={cancelling} onPress={cancel} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  steps: { flexDirection: 'row', gap: 6, marginTop: 16 },
  step: { flex: 1, gap: 6 },
  bar: { height: 6, borderRadius: 3 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: '#fff', padding: 4, borderWidth: 1, borderColor: '#E3E7ED' },
  image: { width: '100%', height: '100%' },
});
