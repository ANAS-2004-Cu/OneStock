import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { showToast } from '../../Backend/Zustand/AppStore';
import { stockOf } from '../../Backend/utils/shop';
import { MAX_WIDTH, radius, useColors, useLayout } from '../../Theme/theme';
import { Button, Price, Txt } from '../ui';
import { cartEntriesOf, setCartQuantity, toggleFavorite } from './useShop';

export const GRID_GAP = 12;

/** Number of columns and card width for a product grid on this screen. */
export const useGrid = (maxWidth = MAX_WIDTH) => {
  const { width, wide } = useLayout();
  const available = Math.min(width, maxWidth) - (wide ? 48 : 32);
  const columns = Math.max(2, Math.min(5, Math.floor(available / 220)));
  return { columns, cardWidth: Math.floor((available - GRID_GAP * (columns - 1)) / columns) };
};

const ProductCard = ({ item, width }: { item: any; width: number }) => {
  const c = useColors();
  const user = useUserStore((state) => state.user);
  const quantity = cartEntriesOf(user?.Cart).find((e) => e.productId === String(item.id))?.quantity ?? 0;
  const favorite = (user?.Fav ?? []).map(String).includes(String(item.id));
  const stock = stockOf(item.stockQuantity);
  const open = () => router.push({ pathname: '/SinglePage', params: { productId: item.id } });

  return (
    <View style={[styles.card, { width, backgroundColor: c.surface, borderColor: c.border }]}>
      {/* The buttons are siblings of the link: nested buttons are invalid on the web. */}
      <TouchableOpacity onPress={open} accessibilityRole="link" accessibilityLabel={item.name}>
        <View style={[styles.imageBox, { height: width * 0.9 }]}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.image} resizeMode="contain" />
            : <Ionicons name="image-outline" size={36} color="#B4BECB" />}
        </View>
        <View style={styles.info}>
          <Txt weight="600" lines={2} style={styles.name}>{item.name}</Txt>
          <Price price={item.price} discount={item.discount} size={16} />
          <Txt size={12} color={stock <= 0 ? c.danger : c.accent} lines={1} style={{ minHeight: 17 }}>
            {stock <= 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : ''}
          </Txt>
        </View>
      </TouchableOpacity>

      {Number(item.discount) > 0 ? (
        <View style={[styles.discount, { backgroundColor: c.accent }]}>
          <Text style={styles.discountText}>-{item.discount}%</Text>
        </View>
      ) : null}
      <TouchableOpacity
        style={styles.heart}
        onPress={() => toggleFavorite(item.id)}
        accessibilityLabel={favorite ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={19} color={favorite ? '#D93636' : '#617083'} />
      </TouchableOpacity>

      <View style={styles.action}>
        {quantity > 0 ? (
          <View style={[styles.stepper, { backgroundColor: c.primarySoft }]}>
            <TouchableOpacity style={styles.step} onPress={() => setCartQuantity(item, quantity - 1)} accessibilityLabel="Decrease quantity">
              <Ionicons name={quantity === 1 ? 'trash-outline' : 'remove'} size={18} color={c.primary} />
            </TouchableOpacity>
            <Txt weight="800" color={c.primary}>{quantity}</Txt>
            <TouchableOpacity style={styles.step} onPress={() => setCartQuantity(item, quantity + 1)} accessibilityLabel="Increase quantity">
              <Ionicons name="add" size={18} color={c.primary} />
            </TouchableOpacity>
          </View>
        ) : (
          <Button
            small
            variant="soft"
            icon="cart-outline"
            title={stock > 0 ? 'Add to cart' : 'Out of stock'}
            disabled={stock <= 0}
            onPress={async () => { if (await setCartQuantity(item, 1)) showToast('Added to cart'); }}
          />
        )}
      </View>
    </View>
  );
};

export default ProductCard;

export const ProductGrid = ({ items, maxWidth }: { items: any[]; maxWidth?: number }) => {
  const { cardWidth } = useGrid(maxWidth);
  return (
    <View style={styles.grid}>
      {items.map((item) => <ProductCard key={item.id} item={item} width={cardWidth} />)}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  // Product photos usually have white backgrounds, so the frame stays white in dark mode too.
  imageBox: { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 10 },
  image: { width: '100%', height: '100%' },
  info: { padding: 10, paddingBottom: 4, gap: 4 },
  name: { minHeight: 38, lineHeight: 19 },
  discount: { position: 'absolute', top: 8, left: 8, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  discountText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  heart: { position: 'absolute', top: 6, right: 6, width: 34, height: 34, borderRadius: 17, backgroundColor: '#ffffffee', alignItems: 'center', justifyContent: 'center' },
  action: { padding: 10, paddingTop: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.sm, height: 34 },
  step: { width: 40, height: 34, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
});
