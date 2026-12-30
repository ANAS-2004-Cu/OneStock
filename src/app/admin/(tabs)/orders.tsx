import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { AdminOrder, confirmPayment, listOrders, searchOrders, setOrderStatus } from '@/services/admin';
import { askConfirm, showToast } from '@/store/app';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES, OrderStatus } from '@/utils/shop';
import { Badge, Button, Card, Chip, ChipRow, Empty, IconName, Input, SkeletonList, Row, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { useDebounced } from '@/hooks/useDebounced';
import { usePaged } from '@/hooks/usePaged';
import { radius, useColors, useLayout } from '@/theme';

const Info = ({ icon, text, strong }: { icon: IconName; text?: string; strong?: boolean }) => {
  const c = useColors();
  if (!text) return null;
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={14} color={c.muted} />
      <Txt size={13} weight={strong ? '700' : '400'} style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
};

export default function AdminOrders() {
  const c = useColors();
  const { wide } = useLayout();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const { items: orders, setItems, loading, reload, hasMore, more } = usePaged(`${filter}|${term}`,
    (cursor) => (term ? searchOrders(term, filter) : listOrders(filter, cursor)));

  /** Shows the change at once and reloads the truth if saving fails. */
  const update = async (id: string, fields: Partial<AdminOrder>, save: () => Promise<unknown>, done: string) => {
    setItems((list) => list.map((o) => (o.id === id ? { ...o, ...fields } : o)));
    try {
      await save();
      showToast(done);
    } catch (error: any) {
      showToast(error?.message || 'Failed to update order', 'error');
    }
    reload();
  };

  const change = (order: AdminOrder, status: OrderStatus) => {
    if (status === order.status) return;
    const apply = () => update(order.id, { status }, () => setOrderStatus(order.id, status), 'Order updated');
    if (status === 'cancelled') {
      askConfirm({ title: 'Cancel order', message: 'Cancel this order and return its items to stock?', confirmText: 'Cancel order', cancelText: 'Keep', danger: true, onConfirm: apply });
    } else apply();
  };

  const markPaid = (order: AdminOrder) =>
    askConfirm({
      title: 'Confirm payment',
      message: `Did ${formatMoney(order.total)} arrive in your account?`,
      onConfirm: () => update(order.id, { paymentStatus: 'paid' }, () => confirmPayment(order.id), 'Payment confirmed'),
    });

  return (
    <Screen
      title="Orders"
      nav={false}
      width={1000}
      onRefresh={reload}
      top={(
        <>
          <Input icon="search" placeholder="Order number, name, phone or email" value={search} onChangeText={setSearch} autoCapitalize="none" containerStyle={{ marginBottom: 10 }} />
          <ChipRow wrap={wide}>
            <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
            {ORDER_STATUSES.map((status) => (
              <Chip key={status} label={ORDER_STATUS_META[status].label} color={ORDER_STATUS_META[status].color} selected={filter === status} onPress={() => setFilter(status)} />
            ))}
          </ChipRow>
        </>
      )}
    >
      {loading && !orders.length ? <SkeletonList count={4} /> : orders.length === 0 ? <Empty icon="receipt-outline" title={term ? 'No orders match' : 'No orders'} /> : orders.map((item) => {
        const address = item.addressSnapshot ?? {};
        const open = expanded === item.id;
        const meta = ORDER_STATUS_META[item.status];
        const transfer = item.paymentMethod === 'TRANSFER';
        const payment = transfer ? `Transfer (${item.paymentStatus === 'paid' ? 'received' : 'not checked'})` : 'Cash on delivery';
        return (
          <Card key={item.id} style={{ marginBottom: 10 }}>
            <TouchableOpacity onPress={() => setExpanded(open ? null : item.id)} accessibilityState={{ expanded: open }}>
              <View style={styles.line}>
                <Txt weight="800" style={{ flex: 1 }}>#{item.id.slice(0, 8)}</Txt>
                <Badge label={meta.label} color={meta.color} icon={meta.icon as IconName} />
              </View>
              <Txt muted size={12}>{item.createdAt?.toLocaleString() ?? ''} · {payment}</Txt>

              <View style={styles.customer}>
                <Info icon="person-outline" text={address.FullName || item.account?.username || 'Customer'} strong />
                <Info icon="mail-outline" text={item.account ? item.account.email : 'Deleted account'} />
                <Info icon="call-outline" text={address.Phone} />
                <Info icon="location-outline" text={[address.Street, address.City].filter(Boolean).join(', ')} />
              </View>

              {item.OrderedProducts.map((product, index) => (
                <View key={index} style={styles.product}>
                  <View style={styles.thumb}>
                    {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" /> : <Ionicons name="image-outline" size={18} color="#B4BECB" />}
                  </View>
                  <Txt lines={2} size={13} style={{ flex: 1 }}>{product.quantity} × {product.name || 'Deleted product'}{[product.size, product.color].filter(Boolean).map((v: string) => ` · ${v}`).join('')}</Txt>
                  <Txt size={13} weight="700">{formatMoney(product.totalItemPrice)}</Txt>
                </View>
              ))}

              <View style={[styles.line, { marginTop: 8 }]}>
                <Txt weight="800" size={16} color={c.primary}>Total {formatMoney(item.total)}</Txt>
                <View style={styles.more}>
                  <Txt muted size={12}>{open ? 'Hide' : 'Manage'}</Txt>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
                </View>
              </View>
            </TouchableOpacity>

            {open && (
              <View style={[styles.details, { borderTopColor: c.border }]}>
                <Row label="Products" value={formatMoney(item.subtotal || item.total - item.shippingFee + item.discount)} />
                <Row label="Shipping" value={formatMoney(item.shippingFee)} />
                {item.discount ? <Row label={`Coupon ${item.couponCode}`} value={`- ${formatMoney(item.discount)}`} /> : null}
                <Txt style={{ marginTop: 8 }}>{[address.Street, address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
                <Txt muted size={11} style={{ userSelect: 'text' }}>Order ID: {item.id}</Txt>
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
      {hasMore ? <Button variant="ghost" title="Load more" busy={loading} onPress={more} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  customer: { marginVertical: 8, gap: 3 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  product: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  thumb: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 2 },
  image: { width: '100%', height: '100%' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  details: { borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
