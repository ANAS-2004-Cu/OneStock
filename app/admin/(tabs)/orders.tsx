import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { AdminOrder, listOrders, setOrderStatus } from '../../../Backend/Firebase/AdminAPI';
import { formatMoney, ORDER_STATUS_META, ORDER_STATUSES, OrderStatus } from '../../../Backend/utils/shop';
import { Card, Chip, confirmAction, Empty, screen, useAdminTheme, useLoader, useToast } from '../../../Components/AdminComponents/ui';
import MiniAlert from '../../../Components/GeneralComponents/MiniAlert';

export default function AdminOrders() {
  const theme = useAdminTheme();
  const { toast, show, hide } = useToast();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const { data, loading, reload } = useLoader(listOrders, (message) => show(message, 'error'));
  const orders = (data ?? []).filter((o) => filter === 'all' || o.status === filter);

  const change = (order: AdminOrder, status: OrderStatus) => {
    if (status === order.status) return;
    const apply = async () => {
      try {
        await setOrderStatus(order.id, status);
        show('Order updated');
        reload();
      } catch (error: any) {
        show(error?.message || 'Failed to update order', 'error');
      }
    };
    if (status === 'cancelled') confirmAction('Cancel order', 'Cancel this order and return its items to stock?', apply);
    else apply();
  };

  return (
    <View style={[screen.root, { backgroundColor: theme.background }]}>
      {toast && <MiniAlert message={toast.message} type={toast.type} onHide={hide} />}
      <Text style={[screen.title, { color: theme.text }]}>Orders</Text>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          <Chip theme={theme} label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          {ORDER_STATUSES.map((status) => (
            <Chip key={status} theme={theme} label={ORDER_STATUS_META[status].label} color={ORDER_STATUS_META[status].color} selected={filter === status} onPress={() => setFilter(status)} />
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={screen.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={loading ? null : <Empty theme={theme} text="No orders" />}
        renderItem={({ item }) => {
          const address = item.addressSnapshot ?? {};
          const open = expanded === item.id;
          return (
            <Card theme={theme}>
              <TouchableOpacity onPress={() => setExpanded(open ? null : item.id)}>
                <View style={[screen.row, { justifyContent: 'space-between' }]}>
                  <Text style={{ color: theme.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>{address.FullName || 'Customer'}</Text>
                  <Text style={{ color: ORDER_STATUS_META[item.status].color, fontWeight: '700' }}>{ORDER_STATUS_META[item.status].label}</Text>
                </View>
                <Text style={{ color: theme.muted, fontSize: 12 }}>
                  {item.createdAt?.toLocaleString() ?? '—'} · {item.OrderedProducts.length} items · {item.paymentMethod}
                </Text>
                <Text style={{ color: theme.accent, fontWeight: '800', marginTop: 4 }}>{formatMoney(item.total)}</Text>
              </TouchableOpacity>

              {open && (
                <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10 }}>
                  {item.OrderedProducts.map((product, index) => (
                    <View key={`${product.productId}-${index}`} style={[screen.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
                      <Text style={{ color: theme.text, flex: 1 }} numberOfLines={1}>{product.name} × {product.quantity}</Text>
                      <Text style={{ color: theme.text }}>{formatMoney(product.totalItemPrice)}</Text>
                    </View>
                  ))}
                  <Text style={{ color: theme.muted, marginTop: 6 }}>Shipping: {formatMoney(item.shippingFee)}</Text>
                  <Text style={{ color: theme.muted }}>{[address.Street, address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Text>
                  <Text style={{ color: theme.muted }} selectable>{address.Phone}</Text>
                  <Text style={{ color: theme.muted, fontSize: 11 }} selectable>Order ID: {item.id}</Text>

                  {item.status !== 'cancelled' && (
                    <View style={[screen.wrap, { marginTop: 10 }]}>
                      {ORDER_STATUSES.map((status) => (
                        <Chip key={status} theme={theme} label={status === 'cancelled' ? 'Cancel order' : ORDER_STATUS_META[status].label} color={ORDER_STATUS_META[status].color} selected={item.status === status} onPress={() => change(item, status)} />
                      ))}
                    </View>
                  )}
                </View>
              )}
            </Card>
          );
        }}
      />
    </View>
  );
}
