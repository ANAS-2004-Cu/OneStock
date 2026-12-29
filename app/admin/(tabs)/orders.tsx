import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { AdminOrder, confirmPayment, listOrders, setOrderStatus } from '../../../Backend/Firebase/AdminAPI';
import { askConfirm, showToast } from '../../../Backend/Zustand/AppStore';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES, OrderStatus } from '../../../Backend/utils/shop';
import { Badge, Button, Card, Chip, Empty, IconName, Loader, Row, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { useLoader } from '../../../Components/ui/useLoader';
import { useColors } from '../../../Theme/theme';

export default function AdminOrders() {
  const c = useColors();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const { data, loading, reload } = useLoader(listOrders);
  const orders = (data ?? []).filter((o) => filter === 'all' || o.status === filter);

  const change = (order: AdminOrder, status: OrderStatus) => {
    if (status === order.status) return;
    const apply = async () => {
      try {
        await setOrderStatus(order.id, status);
        showToast('Order updated');
        reload();
      } catch (error: any) {
        showToast(error?.message || 'Failed to update order', 'error');
      }
    };
    if (status === 'cancelled') {
      askConfirm({ title: 'Cancel order', message: 'Cancel this order and return its items to stock?', confirmText: 'Cancel order', cancelText: 'Keep', danger: true, onConfirm: apply });
    } else apply();
  };

  const markPaid = (order: AdminOrder) =>
    askConfirm({
      title: 'Confirm payment',
      message: `Did ${formatMoney(order.total)} arrive in your account?`,
      onConfirm: async () => {
        try {
          await confirmPayment(order.id);
          showToast('Payment confirmed');
          reload();
        } catch (error: any) {
          showToast(error?.message || 'Failed to update order', 'error');
        }
      },
    });

  return (
    <Screen title="Orders" nav={false} width={1000} onRefresh={reload}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0 }}>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {ORDER_STATUSES.map((status) => (
          <Chip key={status} label={ORDER_STATUS_META[status].label} color={ORDER_STATUS_META[status].color} selected={filter === status} onPress={() => setFilter(status)} />
        ))}
      </ScrollView>
      {loading && !data ? <Loader /> : orders.length === 0 ? <Empty icon="receipt-outline" title="No orders" /> : orders.map((item) => {
        const address = item.addressSnapshot ?? {};
        const open = expanded === item.id;
        const meta = ORDER_STATUS_META[item.status];
        return (
          <Card key={item.id} style={{ marginBottom: 10 }}>
            <TouchableOpacity onPress={() => setExpanded(open ? null : item.id)} accessibilityState={{ expanded: open }}>
              <View style={styles.line}>
                <Txt weight="800" lines={1} style={{ flex: 1 }}>{address.FullName || 'Customer'}</Txt>
                <Badge label={meta.label} color={meta.color} icon={meta.icon as IconName} />
              </View>
              <Txt muted size={12} style={{ marginTop: 2 }}>{item.createdAt?.toLocaleString() ?? ''} · {item.OrderedProducts.length} items · {item.paymentMethod}</Txt>
              <View style={[styles.line, { marginTop: 8 }]}>
                <Txt weight="800" size={16} color={c.primary}>{formatMoney(item.total)}</Txt>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
              </View>
            </TouchableOpacity>

            {open && (
              <View style={[styles.details, { borderTopColor: c.border }]}>
                {item.OrderedProducts.map((product, index) => (
                  <Row key={index} label={`${product.quantity} × ${product.name}`} value={formatMoney(product.totalItemPrice)} />
                ))}
                <Row label="Shipping" value={formatMoney(item.shippingFee)} />
                <Txt style={{ marginTop: 8 }}>{[address.Street, address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
                <Txt muted>{address.Phone}</Txt>
                <Txt muted size={11}>Order ID: {item.id}</Txt>
                {item.paymentMethod === 'TRANSFER' ? (
                  <View style={{ marginTop: 10, gap: 8 }}>
                    <Txt weight="700">Transfer from {item.paymentDetails?.sender}: {item.paymentStatus === 'paid' ? 'received' : 'not checked yet'}</Txt>
                    <View style={styles.wrap}>
                      <Button small variant="outline" icon="image-outline" title="View screenshot" onPress={() => { Linking.openURL(item.paymentDetails?.receiptUrl ?? ''); }} />
                      {item.paymentStatus !== 'paid' ? <Button small icon="checkmark" title="Confirm payment" onPress={() => markPaid(item)} /> : null}
                    </View>
                  </View>
                ) : null}
                {item.status !== 'cancelled' && (
                  <View style={styles.wrap}>
                    {ORDER_STATUSES.map((status) => (
                      <Chip key={status} label={status === 'cancelled' ? 'Cancel order' : ORDER_STATUS_META[status].label} color={ORDER_STATUS_META[status].color} selected={item.status === status} onPress={() => change(item, status)} />
                    ))}
                  </View>
                )}
              </View>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingBottom: 14 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  details: { borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
