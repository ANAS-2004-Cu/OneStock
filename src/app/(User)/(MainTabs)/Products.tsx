import { useLocalSearchParams, router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { getProductsPage, getProductsByIds, getSearchProductsPage } from '@/services/firebase/products';
import { useAppStore } from '@/store/app';
import { t } from '@/i18n';
import { useCartCount } from '@/features/shop/cart';
import { CategoryMenu } from '@/components/shop/Categories';
import { effectivePriceOf } from '@/utils/shop';
import FilterSheet, { Filters, noFilters, SORTS } from '@/components/shop/FilterSheet';
import ProductCard, { GRID_GAP, ProductGridSkeleton, useGrid } from '@/components/shop/ProductCard';
import SearchBox from '@/components/shop/SearchBox';
import { Button, Empty, IconButton, Txt } from '@/components/ui';
import Screen from '@/components/layout/Screen';
import { MAX_WIDTH, useColors, useLayout } from '@/theme';

const PAGE_SIZE = 20;

const sortItems = (items: any[], sort: Filters['sort']) => {
  if (!sort) return items;
  const price = (item: any) => effectivePriceOf(item.price, item.discount);
  return [...items].sort((a, b) => {
    if (sort.startsWith('name')) return (sort === 'name_asc' ? 1 : -1) * String(a.name).localeCompare(String(b.name));
    return (sort === 'price_asc' ? 1 : -1) * (price(a) - price(b));
  });
};

export default function Products() {
  const c = useColors();
  const { wide } = useLayout();
  const { width } = useLayout();
  const params = useLocalSearchParams<{ searchTerm?: string; category?: string; type?: string }>();
  const { categories, topSelling, newArrival } = useAppStore((state) => state.store);
  const cartCount = useCartCount();
  const search = String(params.searchTerm ?? '').trim();
  // The side menu takes part of the width on wide screens.
  const gridWidth = wide && !search && categories.length ? Math.min(width, MAX_WIDTH) - 226 : MAX_WIDTH;
  const { columns, cardWidth } = useGrid(gridWidth);

  const [filters, setFilters] = useState<Filters>(noFilters);
  const [sheet, setSheet] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const cursor = useRef<any>(null);
  const request = useRef(0);

  useEffect(() => {
    setFilters({ ...noFilters, category: params.category ? String(params.category) : null, type: (params.type as Filters['type']) || null });
  }, [params.category, params.type]);

  const curatedIds = filters.type === 'TopSelling' ? topSelling : filters.type === 'NewArrival' ? newArrival : null;

  const load = useCallback(async (reset: boolean) => {
    if (reset) {
      request.current += 1;
      cursor.current = null;
      setLoading(true);
      setItems([]);
    } else {
      setLoadingMore(true);
    }
    const version = request.current;
    try {
      const [field, direction] = filters.sort ? filters.sort.split('_') : [];
      const orderBy = field === 'price' ? 'effectivePrice' : field === 'name' ? 'name' : undefined;
      let page: { items: any[]; cursor: any; hasMore: boolean };
      if (search) {
        page = await getSearchProductsPage({ limit: PAGE_SIZE, cursor: cursor.current, searchText: search }) as any;
      } else if (curatedIds) {
        const start = cursor.current ?? 0;
        const results = await getProductsByIds(curatedIds.slice(start, start + PAGE_SIZE));
        page = { items: results, cursor: start + PAGE_SIZE, hasMore: start + PAGE_SIZE < curatedIds.length };
      } else if (filters.category || filters.min !== null || filters.max !== null) {
        page = await getProductsPage({
          limit: PAGE_SIZE, cursor: cursor.current, category: filters.category, priceMin: filters.min, priceMax: filters.max,
          orderBy: (orderBy ?? 'name') as any, orderDirection: (direction ?? 'asc') as any,
        }) as any;
      } else {
        page = await getProductsPage({ limit: PAGE_SIZE, cursor: cursor.current, orderBy: orderBy as any, orderDirection: direction as any }) as any;
      }
      if (version !== request.current) return;
      cursor.current = page.cursor ?? null;
      setHasMore(Boolean(page.hasMore));
      setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
    } catch {
      if (version === request.current) setHasMore(false);
    } finally {
      if (version === request.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [search, filters, curatedIds]);

  useEffect(() => {
    load(true);
  }, [load]);

  const activeCount = [filters.category, filters.type, filters.sort, filters.min, filters.max].filter((v) => v !== null).length;
  const shown = curatedIds ? sortItems(items, filters.sort) : items;
  const title = search ? t('Results for “{q}”', { q: search })
    : filters.type === 'TopSelling' ? t('Top selling')
      : filters.type === 'NewArrival' ? t('New arrivals')
        : filters.category ?? t('All products');

  const reset = () => {
    setFilters(noFilters);
    router.setParams({ searchTerm: '', category: '', type: '' });
  };

  return (
    <Screen
      scroll={false}
      title={title}
      right={(
        <>
          {(activeCount > 0 || search) ? <Button small variant="ghost" title={t('Reset')} onPress={reset} /> : null}
          {!search && <Button small variant="outline" icon="options-outline" title={activeCount ? t('Filters ({n})', { n: activeCount }) : t('Filters')} onPress={() => setSheet(true)} />}
          {!wide && <IconButton filled icon="cart-outline" label={t('Cart')} badge={cartCount} onPress={() => router.push('/Cart')} />}
        </>
      )}
    >
      {!wide && <SearchBox style={{ marginBottom: 10 }} />}
      <View style={[styles.layout, wide && { flexDirection: 'row' }]}>
        {!search && categories.length > 0 && (
          <CategoryMenu
            vertical={wide}
            items={categories}
            selected={filters.type ? '__none' : filters.category}
            onSelect={(category) => (category ? setFilters({ ...filters, type: null, category }) : reset())}
          />
        )}
        <View style={{ flex: 1 }}>
      {filters.sort ? <Txt size={12} muted style={{ marginBottom: 8 }}>{t('Sorted by {sort}', { sort: t(SORTS.find((s) => s.value === filters.sort)?.label ?? '') })}</Txt> : null}

      {loading ? <ProductGridSkeleton count={columns * 3} maxWidth={gridWidth} /> : (
        <FlatList
          key={columns}
          data={shown}
          numColumns={columns}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <ProductCard item={item} width={cardWidth} />}
          columnWrapperStyle={{ gap: GRID_GAP }}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => load(true)} />}
          onEndReachedThreshold={0.5}
          onEndReached={() => hasMore && !loadingMore && load(false)}
          ListEmptyComponent={<Empty icon="search-outline" title={t('No products found')} text={t('Try another word or remove some filters.')} action={t('Show all products')} onAction={reset} />}
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={c.primary} style={{ margin: 16 }} />
              : hasMore && shown.length ? <Button variant="outline" title={t('Load more')} onPress={() => load(false)} style={{ alignSelf: 'center', marginTop: 8 }} />
                : null
          }
        />
      )}

        </View>
      </View>

      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} categories={categories.map((x) => x.name)} onApply={setFilters} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1, gap: 16 },
  list: { gap: GRID_GAP, paddingBottom: 24, flexGrow: 1 },
});
