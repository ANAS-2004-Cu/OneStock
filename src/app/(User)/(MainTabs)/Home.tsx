import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { getProductsPage, getProductsByIds } from '@/services/firebase/products';
import { Banner, useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { t } from '@/i18n';
import { useCartCount } from '@/features/shop/cart';
import ProductCard, { GRID_GAP, ProductGrid, ProductGridSkeleton, useGrid } from '@/components/shop/ProductCard';
import SearchBox from '@/components/shop/SearchBox';
import { CategoryGrid } from '@/components/shop/Categories';
import { Button, Empty, IconButton, Txt } from '@/components/ui';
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

/** Width / height of each banner picture, as far as they have been read. */
const useImageRatios = (items: Banner[]) => {
  const [ratios, setRatios] = useState<Record<string, number>>({});
  useEffect(() => {
    items.forEach(({ img = '' }) => Image.getSize(img, (w, h) => {
      if (w && h) setRatios((known) => (known[img] ? known : { ...known, [img]: w / h }));
    }, () => {}));
  }, [items]);
  return items.map(({ img = '' }) => ratios[img]).filter(Boolean);
};

const Banners = ({ items }: { items: Banner[] }) => {
  const c = useColors();
  const { width, height: screenHeight, wide } = useLayout();
  const bannerWidth = Math.min(width, MAX_WIDTH) - (wide ? 48 : 32);
  const ratios = useImageRatios(items);
  // Tall enough for the tallest picture, so the page does not jump when the offer changes,
  // but never so tall that it takes the whole screen.
  const narrowest = ratios.length ? Math.min(...ratios) : wide ? 3 : 1.9;
  const height = Math.round(Math.min(bannerWidth / narrowest, screenHeight * 0.55));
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
          <TouchableOpacity key={i} activeOpacity={0.9} onPress={() => openBanner(item)} accessibilityLabel={t('Offer {n}', { n: i + 1 })}>
            <View style={{ width: bannerWidth, height }}>
              {/* A blurred copy fills what a differently shaped picture leaves empty. */}
              <Image source={{ uri: item.img }} style={[StyleSheet.absoluteFill, styles.backdrop]} resizeMode="cover" blurRadius={18} />
              <Image source={{ uri: item.img }} style={{ width: bannerWidth, height }} resizeMode="contain" />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {items.length > 1 && items.map((_, i) => (
          <TouchableOpacity key={i} onPress={() => go(i)} accessibilityLabel={t('Show offer {n}', { n: i + 1 })} hitSlop={6}>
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
        {href ? <Button small variant="ghost" title={t('See all')} onPress={() => router.push({ pathname: '/Products', params: href })} /> : null}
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
  const { width, wide } = useLayout();
  const { columns } = useGrid();
  const cartCount = useCartCount();
  // One line on wide screens, two on phones; the last tile opens the rest.
  const categoryColumns = wide ? 8 : 4;
  const shownCategories = categoryColumns * (wide ? 1 : 2) - 1;
  const { banners, categories, topSelling, newArrival } = useAppStore((state) => state.store);
  const user = useUserStore((state) => state.user);
  const [top, setTop] = useState<any[]>([]);
  const [arrivals, setArrivals] = useState<any[]>([]);
  const [recommended, setRecommended] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const shownBanners = useMemo(() => banners.filter((b) => b.img), [banners]);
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
          <IconButton filled icon="cart-outline" label={t('Cart')} badge={cartCount} onPress={() => router.push('/Cart')} />
          {user ? null : <IconButton filled icon="person-outline" label={t('Sign in')} onPress={() => router.push('/Login')} />}
        </View>
      )}
    >

      <Banners items={shownBanners} />

      {categories.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <View style={styles.sectionHead}>
            <Txt size={19} weight="800">{t('Shop by category')}</Txt>
            <Button small variant="ghost" title={t('See all')} onPress={() => router.push('/Categories')} />
          </View>
          <CategoryGrid
            items={categories.slice(0, shownCategories)}
            width={Math.min(width, MAX_WIDTH) - (wide ? 48 : 32)}
            columns={categoryColumns}
            onPress={(category) => router.push({ pathname: '/Products', params: { category } })}
            onAll={categories.length > shownCategories ? () => router.push('/Categories') : undefined}
          />
        </View>
      )}

      {loading ? <View style={{ marginTop: 26 }}><ProductGridSkeleton count={columns * 2} /></View> : null}
      <Section title={t('Top selling')} items={top} href={{ type: 'TopSelling' }} />
      <Section title={t('New arrivals')} items={arrivals} href={{ type: 'NewArrival' }} />
      {recommended.length > 0 && (
        <View style={{ marginTop: 26 }}>
          <Txt size={19} weight="800" style={{ marginBottom: 12 }}>{t('Picked for you')}</Txt>
          <ProductGrid items={recommended.slice(0, columns * (wide ? 2 : 4))} />
        </View>
      )}
      {empty ? <Empty icon="bag-outline" title={t('Nothing featured yet')} action={t('Browse all products')} onAction={() => router.push('/Products')} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mobileHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  mark: { width: 44, height: 30 },
  banners: { borderRadius: radius.lg, flexGrow: 0 },
  backdrop: { width: '100%', height: '100%', opacity: 0.55 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { height: 8, borderRadius: 4 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, minHeight: 34 },
});
