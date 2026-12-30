import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { getProductsPage, getProductsByIds } from '@/services/firebase/products';
import { Banner, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import ProductCard, { GRID_GAP, ProductGrid, useGrid } from '@/components/shop/ProductCard';
import SearchBox from '@/components/shop/SearchBox';
import { Button, Empty, IconButton, Loader, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { MAX_WIDTH, radius, useColors, useLayout } from '@/theme';

const shuffle = <T,>(list: T[]) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const openBanner = (item: Banner) => {
  if (item.action === 'navigate' && item.id) {
    router.push({ pathname: '/SinglePage', params: { productId: item.id } });
  } else if (item.action === 'search' && item.SearchKey) {
    router.push({ pathname: '/Products', params: { searchTerm: item.SearchKey } });
  } else {
    router.push({ pathname: '/OfferInfo', params: { image: item.img ?? '', content: item.content ?? '' } });
  }
};

const Banners = ({ items }: { items: Banner[] }) => {
  const c = useColors();
  const { width, wide } = useLayout();
  const bannerWidth = Math.min(width, MAX_WIDTH) - (wide ? 48 : 32);
  const height = Math.round(bannerWidth / (wide ? 3 : 1.9));
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const current = Math.min(index, items.length - 1);

  const go = useCallback((next: number) => {
    setIndex(next);
    scroller.current?.scrollTo({ x: next * bannerWidth, animated: true });
  }, [bannerWidth]);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => go((current + 1) % items.length), 4000);
    return () => clearInterval(timer);
  }, [current, go, items.length]);

  if (!items.length) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / bannerWidth))}
        style={[styles.banners, { height, backgroundColor: c.surfaceAlt }]}
      >
        {items.map((item, i) => (
          <TouchableOpacity key={i} activeOpacity={0.9} onPress={() => openBanner(item)} accessibilityLabel={`Offer ${i + 1}`}>
            <Image source={{ uri: item.img }} style={{ width: bannerWidth, height }} resizeMode="cover" />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {items.length > 1 && items.map((_, i) => (
          <TouchableOpacity key={i} onPress={() => go(i)} accessibilityLabel={`Show offer ${i + 1}`} hitSlop={6}>
            <View style={[styles.dot, { backgroundColor: i === current ? c.primary : c.border, width: i === current ? 22 : 8 }]} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

/** A row that scrolls sideways on phones and becomes a single grid line on wide screens. */
const Section = ({ title, items, href }: { title: string; items: any[]; href?: { type?: string } }) => {
  const { wide } = useLayout();
  const { columns, cardWidth } = useGrid();
  if (!items.length) return null;
  return (
    <View style={{ marginTop: 26 }}>
      <View style={styles.sectionHead}>
        <Txt size={19} weight="800">{title}</Txt>
        {href ? <Button small variant="ghost" title="See all" onPress={() => router.push({ pathname: '/Products', params: href })} /> : null}
      </View>
      {wide ? <ProductGrid items={items.slice(0, columns)} /> : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: GRID_GAP }}>
          {items.map((item) => <ProductCard key={item.id} item={item} width={Math.min(cardWidth, 180)} />)}
        </ScrollView>
      )}
    </View>
  );
};

export default function Home() {
  const c = useColors();
  const { wide } = useLayout();
  const { columns } = useGrid();
  const { banners, categories, topSelling, newArrival } = useAppStore((state) => state.store);
  const user = useUserStore((state) => state.user);
  const [top, setTop] = useState<any[]>([]);
  const [arrivals, setArrivals] = useState<any[]>([]);
  const [recommended, setRecommended] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const preferred = useMemo(() => (Array.isArray(user?.preferredCategories) ? user.preferredCategories : []), [user?.preferredCategories]);

  const load = useCallback(async () => {
    const curated = (ids: string[]) => (ids.length ? getProductsByIds(shuffle(ids).slice(0, 10)) : Promise.resolve([]));
    const [topItems, newItems, ...byCategory] = await Promise.all([
      curated(topSelling).catch(() => []),
      curated(newArrival).catch(() => []),
      ...preferred.map((category: string) => getProductsPage({ limit: 8, category }).then((r: any) => r.items).catch(() => [])),
    ]);
    setTop(topItems);
    setArrivals(newItems);
    const unique = new Map((byCategory.flat() as any[]).filter(Boolean).map((item) => [item.id, item]));
    setRecommended(shuffle([...unique.values()]).slice(0, 12));
    setLoading(false);
  }, [topSelling, newArrival, preferred]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    await useAppStore.getState().loadStore().catch(() => {});
    await load();
  };

  const empty = !loading && !banners.length && !top.length && !arrivals.length && !recommended.length;

  return (
    <Screen
      onRefresh={refresh}
      // Wide screens already have the search in the top bar.
      top={wide ? null : (
        <View style={styles.mobileHead}>
          <Image source={require('../../../../assets/images/logo-mark.png')} style={styles.mark} resizeMode="contain" accessibilityLabel="OneStock" />
          <SearchBox style={{ flex: 1 }} />
          {user ? (
            <IconButton filled icon="cart-outline" label="Cart" badge={user.Cart?.length} onPress={() => router.push('/Cart')} />
          ) : (
            <Button small title="Sign in" onPress={() => router.push('/Login')} />
          )}
        </View>
      )}
    >

      <Banners items={banners.filter((b) => b.img)} />

      {categories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.categories, wide && { flexGrow: 1, justifyContent: 'center' }]}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.name}
              style={styles.category}
              onPress={() => router.push({ pathname: '/Products', params: { category: category.name } })}
            >
              <View style={[styles.categoryCircle, { backgroundColor: c.surface, borderColor: c.border }]}>
                {category.image ? <Image source={{ uri: category.image }} style={styles.categoryImage} />
                  : <Ionicons name="pricetag-outline" size={24} color={c.primary} />}
              </View>
              <Txt size={12} weight="600" lines={1}>{category.name}</Txt>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {loading ? <Loader /> : null}
      <Section title="Top selling" items={top} href={{ type: 'TopSelling' }} />
      <Section title="New arrivals" items={arrivals} href={{ type: 'NewArrival' }} />
      {recommended.length > 0 && (
        <View style={{ marginTop: 26 }}>
          <Txt size={19} weight="800" style={{ marginBottom: 12 }}>Picked for you</Txt>
          <ProductGrid items={recommended.slice(0, columns * (wide ? 2 : 4))} />
        </View>
      )}
      {empty ? <Empty icon="bag-outline" title="Nothing featured yet" action="Browse all products" onAction={() => router.push('/Products')} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mobileHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  mark: { width: 44, height: 30 },
  banners: { borderRadius: radius.lg, flexGrow: 0 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { height: 8, borderRadius: 4 },
  categories: { gap: 14, paddingTop: 14 },
  category: { alignItems: 'center', width: 78, gap: 6 },
  categoryCircle: { width: 68, height: 68, borderRadius: 34, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  categoryImage: { width: '100%', height: '100%' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, minHeight: 34 },
});
