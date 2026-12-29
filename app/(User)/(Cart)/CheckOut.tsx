import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useAppStore } from '../../../Backend/Zustand/AppStore';
import { useCheckoutStore } from '../../../Backend/Zustand/CheckoutStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { effectivePriceOf, formatMoney } from '../../../Backend/utils/shop';
import { placeOrder } from '../../../Components/shop/placeOrder';
import { useCartProducts } from '../../../Components/shop/useCartProducts';
import { Button, Card, Empty, IconName, Loader, Row, Sheet, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors, useLayout } from '../../../Theme/theme';

const METHODS: { key: 'CASH' | 'CARD' | 'WALLET'; label: string; hint: string; icon: IconName }[] = [
  { key: 'CASH', label: 'Cash on delivery', hint: 'Pay when the order arrives', icon: 'cash-outline' },
  { key: 'CARD', label: 'Bank card', hint: 'Visa or Mastercard', icon: 'card-outline' },
  { key: 'WALLET', label: 'Mobile wallet', hint: 'Pay from your phone wallet', icon: 'phone-portrait-outline' },
];

export default function Checkout() {
  const c = useColors();
  const { wide } = useLayout();
  const user = useUserStore((state) => state.user);
  const fees = useAppStore((state) => state.store.regionFees);
  const { items, loading, subtotal } = useCartProducts();
  const [addressId, setAddressId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'WALLET'>('CASH');
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(false);

  if (!user) return <Redirect href="/Login" />;

  const addresses: any[] = user.Addresses ?? [];
  const address = addresses.find((a) => a.id === addressId) ?? addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const shippingFee = Number(address ? fees[address.City] : 0) || 0;
  const total = subtotal + (items.length ? shippingFee : 0);

  const submit = async () => {
    if (!address) return setPicking(true);
    const payload = {
      userId: String(user.uid),
      OrderedProducts: items.map(({ product, quantity }) => {
        const finalPrice = effectivePriceOf(product.price, product.discount);
        return {
          productId: product.id || '', name: product.name || '', description: product.description || '',
          image: product.image || '', category: product.category || '', price: Number(product.price) || 0,
          discount: Number(product.discount) || 0, finalPrice, quantity, totalItemPrice: finalPrice * quantity,
        };
      }),
      addressSnapshot: address,
      paymentMethod: method,
      paymentDetails: null,
      shippingFee,
      subtotal,
      total,
    };
    if (method !== 'CASH') {
      useCheckoutStore.setState({ payload });
      router.push(method === 'CARD' ? '/Payments/BankCard' : '/Payments/MobileWallet');
      return;
    }
    setPlacing(true);
    const ok = await placeOrder(payload);
    setPlacing(false);
    if (ok) {
      setDone(true);
      router.replace('/Orders');
    }
  };

  const summary = (
    <Card>
      <Txt weight="800" size={16} style={{ marginBottom: 8 }}>Order summary</Txt>
      {items.map(({ productId, quantity, product }) => (
        <Row key={productId} label={`${quantity} × ${String(product.name || 'Product').slice(0, 34)}`} value={formatMoney(effectivePriceOf(product.price, product.discount) * quantity)} />
      ))}
      <View style={[styles.divider, { backgroundColor: c.border }]} />
      <Row label="Subtotal" value={formatMoney(subtotal)} />
      <Row label="Shipping" value={address ? formatMoney(shippingFee) : 'Choose an address'} />
      <Row label="Total" value={formatMoney(total)} strong color={c.primary} />
      <Button
        title={method === 'CASH' ? 'Place order' : 'Continue to payment'}
        icon="checkmark"
        busy={placing}
        disabled={!items.length}
        onPress={submit}
        style={{ marginTop: 12 }}
      />
    </Card>
  );

  return (
    <Screen title="Checkout" back width={1000}>
      {loading && !items.length ? <Loader /> : !items.length && !done ? (
        <Empty icon="cart-outline" title="Your cart is empty" action="Start shopping" onAction={() => router.replace('/Home')} />
      ) : (
        <View style={[styles.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
          <View style={[{ gap: 14 }, wide && { flex: 3 }]}>
            <Card>
              <View style={styles.head}>
                <Txt weight="800" size={16}>Delivery address</Txt>
                <Button small variant="ghost" title={address ? 'Change' : 'Add'} onPress={() => (addresses.length ? setPicking(true) : router.push('/Address'))} />
              </View>
              {address ? (
                <>
                  <Txt weight="700">{address.FullName}</Txt>
                  <Txt muted>{address.Street}</Txt>
                  <Txt muted>{[address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
                  <Txt muted>{address.Phone}</Txt>
                </>
              ) : <Txt muted>Add an address so we know where to deliver.</Txt>}
            </Card>
            <Card>
              <Txt weight="800" size={16} style={{ marginBottom: 10 }}>Payment method</Txt>
              {METHODS.map((m) => {
                const selected = method === m.key;
                return (
                  <TouchableOpacity
                    key={m.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setMethod(m.key)}
                    style={[styles.option, { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : 'transparent' }]}
                  >
                    <Ionicons name={m.icon} size={22} color={selected ? c.primary : c.muted} />
                    <View style={{ flex: 1 }}>
                      <Txt weight="700">{m.label}</Txt>
                      <Txt size={12} muted>{m.hint}</Txt>
                    </View>
                    <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? c.primary : c.muted} />
                  </TouchableOpacity>
                );
              })}
            </Card>
          </View>
          <View style={wide && { flex: 2 }}>{summary}</View>
        </View>
      )}

      <Sheet visible={picking} onClose={() => setPicking(false)} title="Choose an address" footer={<Button variant="outline" title="Manage addresses" onPress={() => { setPicking(false); router.push('/Address'); }} />}>
        {addresses.length === 0 ? <Txt muted>No saved addresses yet.</Txt> : addresses.map((a) => (
          <TouchableOpacity
            key={a.id}
            onPress={() => { setAddressId(a.id); setPicking(false); }}
            style={[styles.option, { borderColor: address?.id === a.id ? c.primary : c.border, backgroundColor: c.surface }]}
          >
            <View style={{ flex: 1 }}>
              <Txt weight="700">{a.FullName}{a.isDefault ? ' · Default' : ''}</Txt>
              <Txt muted size={13}>{[a.Street, a.City, a.State].filter(Boolean).join(', ')}</Txt>
            </View>
          </TouchableOpacity>
        ))}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { gap: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  divider: { height: 1, marginVertical: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.md, padding: 12, marginBottom: 8 },
});
