import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { t } from '@/i18n';
import { askConfirm, showToast, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { effectivePriceOf, formatMoney, maxAllowedFor } from '@/utils/shop';
import { useCartProducts } from '@/hooks/useCartProducts';
import { clearCart, setCartQuantity } from '@/features/shop/cart';
import { Button, Card, Empty, IconButton, Row, Skeleton, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors, useLayout } from '@/theme';

export default function Cart() {
  const c = useColors();
  const { wide } = useLayout();
  const { items, loading, subtotal } = useCartProducts();
  const signedIn = useUserStore((state) => Boolean(state.user));
  const freeOver = useAppStore((state) => state.store.freeShippingOver);
  const toFree = Math.max(0, freeOver - subtotal);

  const checkout = () => router.push(signedIn ? '/CheckOut' : { pathname: '/Login', params: { next: 'checkout' } });

  const summary = (
    <>
      {freeOver > 0 ? (
        <View style={{ gap: 6, marginBottom: 8 }}>
          <Txt size={13} weight="700" color={toFree ? c.text : c.success}>
            {toFree ? t('You are {amount} away from free shipping', { amount: formatMoney(toFree) }) : t('Your order ships free')}
          </Txt>
          <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
            <View style={[styles.fill, { width: `${Math.min(100, (subtotal / freeOver) * 100)}%`, backgroundColor: toFree ? c.accent : c.success }]} />
          </View>
        </View>
      ) : null}
      <Row label={t('Subtotal')} value={formatMoney(subtotal)} strong />
      <Txt muted size={12} style={{ marginBottom: 10 }}>{t('Shipping is calculated at checkout.')}</Txt>
      <Button title={t(signedIn ? 'Checkout' : 'Sign in to checkout')} icon="checkmark" onPress={checkout} />
    </>
  );

  return (
    <Screen
      title={items.length ? t('Cart ({n})', { n: items.length }) : t('Cart')}
      back
      width={1000}
      right={items.length ? (
        <Button small variant="ghost" title={t('Clear all')} onPress={() => askConfirm({ title: 'Clear your cart?', confirmText: 'Clear', danger: true, onConfirm: clearCart })} />
      ) : null}
      footer={!wide && items.length ? summary : undefined}
    >
      {loading && !items.length ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 114, marginBottom: 12 }} />) : !items.length ? (
        <Empty icon="cart-outline" title={t('Your cart is empty')} text={t('Products you add will show up here.')} action={t('Start shopping')} onAction={() => router.replace('/Home')} />
      ) : (
        <View style={[wide && styles.columns]}>
          <View style={[{ gap: 12 }, wide && { flex: 2 }]}>
            {items.map(({ key, productId, quantity, size, color, product }) => {
              const unit = effectivePriceOf(product.price, product.discount);
              const choice = { size, color };
              const item = { ...product, id: productId };
              return (
                <Card key={key} style={styles.item}>
                  <TouchableOpacity onPress={() => router.push({ pathname: '/SinglePage', params: { productId } })} style={styles.imageBox}>
                    {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" />
                      : <Ionicons name="image-outline" size={26} color="#B4BECB" />}
                  </TouchableOpacity>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Txt weight="700" lines={2}>{product.name || t('Unavailable product')}</Txt>
                    {size || color ? <Txt size={12} muted>{[size && `${t('Size')}: ${size}`, color && `${t('Color')}: ${color}`].filter(Boolean).join(' · ')}</Txt> : null}
                    <Txt size={12} muted>{t('{price} each', { price: formatMoney(unit) })}</Txt>
                    <View style={styles.bottom}>
                      <View style={[styles.stepper, { borderColor: c.border }]}>
                        <IconButton icon="remove" label={t('Decrease quantity')} onPress={() => quantity > 1 ? setCartQuantity(item, quantity - 1, choice) : showToast('Use the bin to remove it', 'error')} />
                        <Txt weight="800">{quantity}</Txt>
                        <IconButton icon="add" label={t('Increase quantity')} color={quantity >= maxAllowedFor(product) ? c.border : c.text} onPress={() => setCartQuantity(item, quantity + 1, choice)} />
                      </View>
                      <Txt weight="800" size={16}>{formatMoney(unit * quantity)}</Txt>
                    </View>
                  </View>
                  <IconButton icon="trash-outline" color={c.danger} label={t('Remove item')} onPress={() => setCartQuantity(item, 0, choice)} />
                </Card>
              );
            })}
          </View>
          {wide ? <Card style={{ flex: 1, alignSelf: 'flex-start' }}>{summary}</Card> : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: 20 },
  item: { flexDirection: 'row', gap: 12, padding: 12 },
  imageBox: { width: 88, height: 88, borderRadius: radius.md, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 4 },
  image: { width: '100%', height: '100%' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill },
});
