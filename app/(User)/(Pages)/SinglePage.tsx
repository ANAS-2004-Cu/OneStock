import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { getFilteredProductsPage, getProductById } from '../../../Backend/Firebase/DBAPI';
import { showToast } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { stockOf } from '../../../Backend/utils/shop';
import { ProductGrid } from '../../../Components/shop/ProductCard';
import Reviews from '../../../Components/shop/Reviews';
import { cartEntriesOf, setCartQuantity, toggleFavorite } from '../../../Components/shop/useShop';
import { Badge, Button, Card, Empty, IconButton, Loader, Price, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';
import { radius, useColors, useLayout } from '../../../Theme/theme';

/** Descriptions written as "Label: value" lines are shown as a table. */
const detailsOf = (description: string) =>
  description.split('\n').filter((line) => line.trim()).map((line) => {
    const [label, ...rest] = line.split(': ');
    return rest.length ? { label, value: rest.join(': ') } : { label: '', value: line };
  });

export default function ProductPage() {
  const c = useColors();
  const { wide } = useLayout();
  const params = useLocalSearchParams<{ productId?: string; id?: string }>();
  const id = String(params.productId ?? params.id ?? '');
  const user = useUserStore((state) => state.user);
  const [product, setProduct] = useState<any>(undefined);
  const [related, setRelated] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    setProduct(undefined);
    setRelated([]);
    (async () => {
      const found = id ? await getProductById(id).catch(() => null) : null;
      if (!active) return;
      setProduct(found);
      if (!found?.category) return;
      const page: any = await getFilteredProductsPage({ limit: 6, category: String(found.category) }).catch(() => ({ items: [] }));
      if (active) setRelated(page.items.filter((p: any) => String(p.id) !== id).slice(0, 5));
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (product === undefined) return <Screen title="Product" back><Loader /></Screen>;
  if (!product) {
    return (
      <Screen title="Product" back>
        <Empty icon="alert-circle-outline" title="This product is no longer available" action="Browse products" onAction={() => router.replace('/Products')} />
      </Screen>
    );
  }

  const stock = stockOf(product.stockQuantity);
  const quantity = cartEntriesOf(user?.Cart).find((e) => e.productId === id)?.quantity ?? 0;
  const favorite = (user?.Fav ?? []).map(String).includes(id);
  const cartCount = user?.Cart?.length ?? 0;

  const actions = stock <= 0 ? <Button title="Out of stock" disabled onPress={() => {}} style={{ flex: 1 }} />
    : quantity > 0 ? (
      <>
        <View style={[styles.stepper, { borderColor: c.border }]}>
          <IconButton icon={quantity === 1 ? 'trash-outline' : 'remove'} label="Decrease quantity" onPress={() => setCartQuantity(product, quantity - 1)} />
          <Txt weight="800" size={16}>{quantity}</Txt>
          <IconButton icon="add" label="Increase quantity" onPress={() => setCartQuantity(product, quantity + 1)} />
        </View>
        <Button icon="cart" title="Go to cart" onPress={() => router.push('/Cart')} style={{ flex: 1 }} />
      </>
    ) : (
      <Button
        icon="cart-outline"
        title="Add to cart"
        style={{ flex: 1 }}
        onPress={async () => { if (await setCartQuantity(product, 1)) showToast('Added to cart'); }}
      />
    );

  return (
    <Screen
      title={wide ? undefined : 'Product'}
      back
      right={<IconButton filled icon="cart-outline" label="Cart" badge={cartCount} onPress={() => router.push('/Cart')} />}
      footer={wide ? undefined : <View style={styles.actions}>{actions}</View>}
    >
      <View style={[styles.top, wide && styles.topWide]}>
        <View style={[styles.imageBox, wide ? { flex: 1, height: 480 } : { height: 320 }]}>
          {product.image ? <Image source={{ uri: product.image }} style={styles.image} resizeMode="contain" />
            : <Ionicons name="image-outline" size={64} color="#B4BECB" />}
        </View>
        <View style={[wide && { flex: 1 }, { gap: 10 }]}>
          <View style={styles.titleRow}>
            <Txt size={wide ? 28 : 22} weight="800" style={{ flex: 1 }}>{product.name}</Txt>
            <IconButton
              filled
              icon={favorite ? 'heart' : 'heart-outline'}
              color={favorite ? c.danger : c.muted}
              label={favorite ? 'Remove from wishlist' : 'Add to wishlist'}
              onPress={() => toggleFavorite(id)}
            />
          </View>
          {product.category ? <Badge label={product.category} color={c.primary} /> : null}
          <View style={styles.priceRow}>
            <Price price={product.price} discount={product.discount} size={26} />
            {Number(product.discount) > 0 ? <Badge label={`-${product.discount}%`} color={c.accent} /> : null}
          </View>
          <Badge
            icon={stock > 0 ? 'checkmark-circle' : 'close-circle'}
            color={stock <= 0 ? c.danger : stock <= 5 ? c.accent : c.success}
            label={stock <= 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : 'In stock'}
          />
          {wide ? <View style={[styles.actions, { marginTop: 8 }]}>{actions}</View> : null}
          {product.description ? (
            <Card style={{ marginTop: 8 }}>
              <Txt weight="800" size={16} style={{ marginBottom: 8 }}>Details</Txt>
              {detailsOf(String(product.description)).map((line, index) => (
                <View key={index} style={[styles.detail, index > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  {line.label ? <Txt muted style={styles.detailLabel}>{line.label}</Txt> : null}
                  <Txt style={{ flex: 1 }}>{line.value}</Txt>
                </View>
              ))}
            </Card>
          ) : null}
        </View>
      </View>

      <Reviews productId={id} />

      {related.length > 0 && (
        <View style={{ marginTop: 28 }}>
          <Txt size={19} weight="800" style={{ marginBottom: 12 }}>You may also like</Txt>
          <ProductGrid items={related} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: 18 },
  topWide: { flexDirection: 'row', gap: 32, alignItems: 'flex-start', paddingTop: 24 },
  imageBox: { backgroundColor: '#fff', borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', padding: 16 },
  image: { width: '100%', height: '100%' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, gap: 4 },
  detail: { flexDirection: 'row', gap: 12, paddingVertical: 9 },
  detailLabel: { width: 120 },
});
