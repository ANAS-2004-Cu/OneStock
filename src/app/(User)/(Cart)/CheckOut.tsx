import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { shippingFor } from '@shared/pricing';
import { t } from '@/i18n';
import { showToast, useAppStore } from '@/store/app';
import { useCheckoutStore } from '@/store/checkout';
import { useUserStore } from '@/store/user';
import { effectivePriceOf, formatMoney } from '@/utils/shop';
import { apiPost } from '@/services/server';
import { placeOrder } from '@/features/shop/placeOrder';
import { useCartProducts } from '@/hooks/useCartProducts';
import { Badge, Button, Card, Empty, Input, IconName, Row, SkeletonList, Sheet, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors, useLayout } from '@/theme';

type Method = 'CASH' | 'TRANSFER';

const METHODS: { key: Method; label: string; hint: string; icon: IconName }[] = [
  { key: 'CASH', label: 'Cash on delivery', hint: 'Pay when the order arrives', icon: 'cash-outline' },
  { key: 'TRANSFER', label: 'InstaPay or mobile wallet', hint: 'Transfer now and attach a screenshot', icon: 'phone-portrait-outline' },
];

export default function Checkout() {
  const c = useColors();
  const params = useLocalSearchParams<{ code?: string }>();
  const { wide } = useLayout();
  const user = useUserStore((state) => state.user);
  const fees = useAppStore((state) => state.store.regionFees);
  const payment = useAppStore((state) => state.store.payment);
  const freeOver = useAppStore((state) => state.store.freeShippingOver);
  // Transfer is offered only once the store has saved an account to transfer to.
  const methods = METHODS.filter((m) => m.key === 'CASH' || payment.instapay || payment.wallet);
  const { items, loading, subtotal } = useCartProducts();
  const [addressId, setAddressId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [method, setMethod] = useState<Method>('CASH');
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(false);
  const [code, setCode] = useState(() => String(params.code ?? ''));
  const [applied, setApplied] = useState<{ couponCode: string; discount: number; for: string } | null>(null);
  const [checking, setChecking] = useState(false);

  if (!user) return <Redirect href={{ pathname: '/Login', params: { next: 'checkout' } }} />;

  const addresses: any[] = user.Addresses ?? [];
  const address = addresses.find((a) => a.id === addressId) ?? addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const shippingFee = shippingFor(address ? fees[address.City] : 0, subtotal, freeOver);
  // A coupon is valid for exactly the cart it was checked against.
  const cartKey = [address?.id, method, subtotal, shippingFee, ...items.map((i) => `${i.key}x${i.quantity}`)].join('|');
  const coupon = applied?.for === cartKey ? applied : null;
  const total = subtotal + (items.length ? shippingFee : 0) - (coupon?.discount ?? 0);
  const cartItems = items.map(({ productId, quantity, size, color }) => ({ productId, quantity, size, color }));

  const applyCode = async () => {
    if (!address) return setPicking(true);
    if (!code.trim()) return showToast('Enter a coupon code', 'error');
    setChecking(true);
    try {
      const quote = await apiPost<{ couponCode: string; discount: number }>('/orders/preview', {
        items: cartItems, addressId: address.id, paymentMethod: method, couponCode: code,
      });
      setApplied({ ...quote, for: cartKey });
    } catch (error: any) {
      setApplied(null);
      showToast(error?.message || 'Could not check the code', 'error');
    } finally {
      setChecking(false);
    }
  };

  const submit = async () => {
    if (!address) return setPicking(true);
    const request = {
      items: cartItems,
      addressId: address.id,
      paymentMethod: method,
      expectedTotal: total,
      couponCode: coupon?.couponCode,
    };
    if (method === 'TRANSFER') {
      useCheckoutStore.setState({ payload: request });
      router.push('/Payments/Transfer');
      return;
    }
    setPlacing(true);
    const ok = await placeOrder(request);
    setPlacing(false);
    if (ok) {
      setDone(true);
      router.replace('/Orders');
    }
  };

  const summary = (
    <Card>
      <Txt weight="800" size={16} style={{ marginBottom: 8 }}>{t('Order summary')}</Txt>
      {items.map(({ key, quantity, size, color, product }) => (
        <Row key={key} label={`${quantity} × ${String(product.name || t('Product')).slice(0, 34)}${[size, color].filter(Boolean).map((v) => ` · ${v}`).join('')}`} value={formatMoney(effectivePriceOf(product.price, product.discount) * quantity)} />
      ))}
      <View style={[styles.divider, { backgroundColor: c.border }]} />
      <View style={styles.coupon}>
        <Input placeholder={t('Coupon code')} value={code} onChangeText={setCode} autoCapitalize="characters" containerStyle={{ flex: 1, marginBottom: 0 }} />
        <Button small variant="soft" title={t(coupon ? 'Applied' : 'Apply')} busy={checking} disabled={!items.length} onPress={applyCode} />
      </View>
      <Button small variant="ghost" title={t('My coupons')} onPress={() => router.push('/Coupons')} style={{ alignSelf: 'flex-start' }} />
      <Row label={t('Subtotal')} value={formatMoney(subtotal)} />
      <Row label={t('Shipping')} value={!address ? t('Choose an address') : shippingFee ? formatMoney(shippingFee) : t('Free')} />
      {coupon ? <Row label={t('Coupon {code}', { code: coupon.couponCode })} value={`- ${formatMoney(coupon.discount)}`} color={c.success} /> : null}
      <Row label={t('Total')} value={formatMoney(total)} strong color={c.primary} />
      <Button
        title={t(method === 'CASH' ? 'Place order' : 'Continue to payment')}
        icon="checkmark"
        busy={placing}
        disabled={!items.length}
        onPress={submit}
        style={{ marginTop: 12 }}
      />
    </Card>
  );

  return (
    <Screen title={t('Checkout')} back width={1000}>
      {loading && !items.length ? <SkeletonList height={150} /> : !items.length && !done ? (
        <Empty icon="cart-outline" title={t('Your cart is empty')} action={t('Start shopping')} onAction={() => router.replace('/Home')} />
      ) : (
        <View style={[styles.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
          <View style={[{ gap: 14 }, wide && { flex: 3 }]}>
            <Card>
              <View style={styles.head}>
                <Txt weight="800" size={16}>{t('Delivery address')}</Txt>
                <Button small variant="ghost" title={t(address ? 'Change' : 'Add')} onPress={() => (addresses.length ? setPicking(true) : router.push('/Address'))} />
              </View>
              {address ? (
                <>
                  <Txt weight="700">{address.FullName}</Txt>
                  <Txt muted>{address.Street}</Txt>
                  <Txt muted>{[address.City, address.State, address.ZIP].filter(Boolean).join(', ')}</Txt>
                  <Txt muted>{address.Phone}</Txt>
                </>
              ) : <Txt muted>{t('Add an address so we know where to deliver.')}</Txt>}
            </Card>
            <Card>
              <Txt weight="800" size={16} style={{ marginBottom: 10 }}>{t('Payment method')}</Txt>
              {methods.map((m) => {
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
                      <Txt weight="700">{t(m.label)}</Txt>
                      <Txt size={12} muted>{t(m.hint)}</Txt>
                    </View>
                    <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? c.primary : c.muted} />
                  </TouchableOpacity>
                );
              })}
              {/* Shown until a payment gateway is connected. */}
              <View style={[styles.option, { borderColor: c.border, opacity: 0.55, marginBottom: 0 }]}>
                <Ionicons name="card-outline" size={22} color={c.muted} />
                <Txt weight="700" style={{ flex: 1 }}>{t('Bank card')}</Txt>
                <Badge label={t('Coming soon')} color={c.muted} />
              </View>
            </Card>
          </View>
          <View style={wide && { flex: 2 }}>{summary}</View>
        </View>
      )}

      <Sheet visible={picking} onClose={() => setPicking(false)} title={t('Choose an address')} footer={<Button variant="outline" title={t('Manage addresses')} onPress={() => { setPicking(false); router.push('/Address'); }} />}>
        {addresses.length === 0 ? <Txt muted>{t('No saved addresses yet.')}</Txt> : addresses.map((a) => (
          <TouchableOpacity
            key={a.id}
            onPress={() => { setAddressId(a.id); setPicking(false); }}
            style={[styles.option, { borderColor: address?.id === a.id ? c.primary : c.border, backgroundColor: c.surface }]}
          >
            <View style={{ flex: 1 }}>
              <Txt weight="700">{a.FullName}{a.isDefault ? ` · ${t('Default')}` : ''}</Txt>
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
  coupon: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  divider: { height: 1, marginVertical: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.md, padding: 12, marginBottom: 8 },
});
