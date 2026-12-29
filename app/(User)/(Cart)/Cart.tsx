import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { askConfirm, showToast } from '../../../Backend/Zustand/AppStore';
import { effectivePriceOf, formatMoney, maxAllowedFor } from '../../../Backend/utils/shop';
import { useCartProducts } from '../../../Components/shop/useCartProducts';
import { clearCart, setCartQuantity } from '../../../Components/shop/useShop';
import { Button, Card, Empty, IconButton, Loader, Row, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors, useLayout } from '../../../Theme/theme';

export default function Cart() {
  const c = useColors();
  const { wide } = useLayout();
  const { items, loading, subtotal } = useCartProducts();

  const summary = (
    <>
      <Row label="Subtotal" value={formatMoney(subtotal)} strong />
      <Txt muted size={12} style={{ marginBottom: 10 }}>Shipping is calculated at checkout.</Txt>
      <Button title="Checkout" icon="arrow-forward" onPress={() => router.push('/CheckOut')} />
    </>
  );

  return (
    <Screen
      title={items.length ? `Cart (${items.length})` : 'Cart'}
      back
      width={1000}
      right={items.length ? (
        <Button small variant="ghost" title="Clear all" onPress={() => askConfirm({ title: 'Clear your cart?', confirmText: 'Clear', danger: true, onConfirm: clearCart })} />
      ) : null}
      footer={!wide && items.length ? summary : undefined}
    >
      {loading && !items.length ? <Loader /> : !items.length ? (
        <Empty icon="cart-outline" title="Your cart is empty" text="Products you add will show up here." action="Start shopping" onAction={() => router.replace('/Home')} />
      ) : (
        <View style={[wide && styles.columns]}>
          <View style={[{ gap: 12 }, wide && { flex: 2 }]}>
            {items.map(({ productId, quantity, product }) => {
              const unit = effectivePriceOf(product.price, product.discount);
              return (
                <Card key={productId} style={styles.item}>
                  <TouchableOpacity onPress={() => router.push({ pathname: '/SinglePage', params: { productId } })} style={styles.imageBox}>
                    {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" />
                      : <Ionicons name="image-outline" size={26} color="#B4BECB" />}
                  </TouchableOpacity>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Txt weight="700" lines={2}>{product.name || 'Unavailable product'}</Txt>
                    <Txt size={12} muted>{formatMoney(unit)} each</Txt>
                    <View style={styles.bottom}>
                      <View style={[styles.stepper, { borderColor: c.border }]}>
                        <IconButton icon="remove" label="Decrease quantity" onPress={() => quantity > 1 ? setCartQuantity({ ...product, id: productId }, quantity - 1) : showToast('Use the bin to remove it', 'error')} />
                        <Txt weight="800">{quantity}</Txt>
                        <IconButton icon="add" label="Increase quantity" color={quantity >= maxAllowedFor(product) ? c.border : c.text} onPress={() => setCartQuantity({ ...product, id: productId }, quantity + 1)} />
                      </View>
                      <Txt weight="800" size={16}>{formatMoney(unit * quantity)}</Txt>
                    </View>
                  </View>
                  <IconButton icon="trash-outline" color={c.danger} label="Remove item" onPress={() => setCartQuantity({ ...product, id: productId }, 0)} />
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
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill },
});
