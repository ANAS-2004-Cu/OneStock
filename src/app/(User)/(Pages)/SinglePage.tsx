import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { lineKey, optionsOf } from '@shared/pricing';
import { SITE_URL } from '@/config';
import { t } from '@/i18n';
import { getProductsPage, getProductById } from '@/services/firebase/products';
import { showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { effectivePriceOf, formatMoney, stockOf } from '@/utils/shop';
import Gallery from '@/components/shop/Gallery';
import { ProductGrid } from '@/components/shop/ProductCard';
import Reviews from '@/components/shop/Reviews';
import { addToCart, cartEntriesOf, setCartQuantity, toggleFavorite, useCart, useCartCount } from '@/features/shop/cart';
import { Badge, Button, Card, Chip, Empty, IconButton, Price, Skeleton, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { radius, useColors, useLayout } from '@/theme';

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
  const cart = useCart();
  const cartCount = useCartCount();
  const [product, setProduct] = useState<any>(undefined);
  const [related, setRelated] = useState<any[]>([]);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');

  useEffect(() => {
    let active = true;
    setProduct(undefined);
    setRelated([]);
    setSize('');
    setColor('');
    (async () => {
      const found = id ? await getProductById(id).catch(() => null) : null;
      if (!active) return;
      setProduct(found);
      if (!found?.category) return;
      const page: any = await getProductsPage({ limit: 6, category: String(found.category) }).catch(() => ({ items: [] }));
      if (active) setRelated(page.items.filter((p: any) => String(p.id) !== id).slice(0, 5));
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (product === undefined) {
    return (
      <Screen title={t('Product')} back>
        <View style={[styles.top, wide && styles.topWide]}>
          <Skeleton style={[{ borderRadius: radius.lg }, wide ? { flex: 1, height: 480 } : { height: 320 }]} />
          <View style={[wide && { flex: 1 }, { gap: 12 }]}>
            <Skeleton style={{ height: 28, width: '80%' }} />
            <Skeleton style={{ height: 24, width: '35%' }} />
            <Skeleton style={{ height: 120 }} />
          </View>
        </View>
      </Screen>
    );
  }
  if (!product) {
    return (
      <Screen title={t('Product')} back>
        <Empty icon="alert-circle-outline" title={t('This product is no longer available')} action={t('Browse products')} onAction={() => router.replace('/Products')} />
      </Screen>
    );
  }

  const stock = stockOf(product.stockQuantity);
  const { sizes, colors } = optionsOf(product);
  // A single choice needs no tap.
  const choice = { size: size || (sizes.length === 1 ? sizes[0] : ''), color: color || (colors.length === 1 ? colors[0] : '') };
  const missing = sizes.length && !choice.size ? 'Choose a size' : colors.length && !choice.color ? 'Choose a color' : '';
  const key = lineKey({ productId: id, ...choice });
  const quantity = missing ? 0 : cartEntriesOf(cart).find((e) => lineKey(e) === key)?.quantity ?? 0;
  const favorite = (user?.Fav ?? []).map(String).includes(id);
  const images = [...new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean).map(String))];

  const share = () => {
    const price = formatMoney(effectivePriceOf(product.price, product.discount));
    const text = `${t('Check out this product on OneStock: {name} - {price}', { name: product.name, price })}\n${SITE_URL}/SinglePage?productId=${encodeURIComponent(id)}`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {});
  };

  const actions = stock <= 0 ? <Button title={t('Out of stock')} disabled onPress={() => {}} style={{ flex: 1 }} />
    : quantity > 0 ? (
      <>
        <View style={[styles.stepper, { borderColor: c.border }]}>
          <IconButton icon={quantity === 1 ? 'trash-outline' : 'remove'} label={t('Decrease quantity')} onPress={() => setCartQuantity(product, quantity - 1, choice)} />
          <Txt weight="800" size={16}>{quantity}</Txt>
          <IconButton icon="add" label={t('Increase quantity')} onPress={() => setCartQuantity(product, quantity + 1, choice)} />
        </View>
        <Button icon="cart" title={t('Go to cart')} onPress={() => router.push('/Cart')} style={{ flex: 1 }} />
      </>
    ) : (
      <Button
        icon="cart-outline"
        title={t('Add to cart')}
        style={{ flex: 1 }}
        onPress={() => { if (missing) showToast(missing, 'error'); else addToCart(product, choice); }}
      />
    );

  const picker = (label: string, options: string[], selected: string, onSelect: (value: string) => void) => (options.length ? (
    <View style={{ gap: 6 }}>
      <Txt weight="700">{t(label)}</Txt>
      <View style={styles.options}>
        {options.map((option) => <Chip key={option} label={option} selected={selected === option} onPress={() => onSelect(option)} />)}
      </View>
    </View>
  ) : null);

  return (
    <Screen
      title={wide ? undefined : t('Product')}
      back
      right={<IconButton filled icon="cart-outline" label={t('Cart')} badge={cartCount} onPress={() => router.push('/Cart')} />}
      footer={wide ? undefined : <View style={styles.actions}>{actions}</View>}
    >
      <View style={[styles.top, wide && styles.topWide]}>
        <View style={wide && { flex: 1 }}>
          <Gallery key={id} images={images} height={wide ? 480 : 320} />
        </View>
        <View style={[wide && { flex: 1 }, { gap: 10 }]}>
          <View style={styles.titleRow}>
            <Txt size={wide ? 28 : 22} weight="800" style={{ flex: 1 }}>{product.name}</Txt>
            <IconButton
              filled
              icon={favorite ? 'heart' : 'heart-outline'}
              color={favorite ? c.danger : c.muted}
              label={t(favorite ? 'Remove from wishlist' : 'Add to wishlist')}
              onPress={() => toggleFavorite(id)}
            />
          </View>
          {product.category ? <Badge label={product.category} color={c.primary} /> : null}
          <View style={styles.priceRow}>
            <Price price={product.price} discount={product.discount} size={26} />
            {Number(product.discount) > 0 ? <Badge label={`-${product.discount}%`} color={c.accentText} /> : null}
          </View>
          <Badge
            icon={stock > 0 ? 'checkmark-circle' : 'close-circle'}
            color={stock <= 0 ? c.danger : stock <= 5 ? c.accentText : c.success}
            label={stock <= 0 ? t('Out of stock') : stock <= 5 ? t('Only {n} left', { n: stock }) : t('In stock')}
          />
          {picker('Size', sizes, choice.size, setSize)}
          {picker('Color', colors, choice.color, setColor)}
          {wide ? <View style={[styles.actions, { marginTop: 8 }]}>{actions}</View> : null}
          <Button variant="outline" icon="logo-whatsapp" title={t('Share on WhatsApp')} onPress={share} />
          {product.description ? (
            <Card style={{ marginTop: 8 }}>
              <Txt weight="800" size={16} style={{ marginBottom: 8 }}>{t('Details')}</Txt>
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
          <Txt size={19} weight="800" style={{ marginBottom: 12 }}>{t('You may also like')}</Txt>
          <ProductGrid items={related} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: 18 },
  topWide: { flexDirection: 'row', gap: 32, alignItems: 'flex-start', paddingTop: 24 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, gap: 4 },
  detail: { flexDirection: 'row', gap: 12, paddingVertical: 9 },
  detailLabel: { width: 120 },
});
