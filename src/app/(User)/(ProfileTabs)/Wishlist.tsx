import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { getProductsByIds } from '@/services/firebase/products';
import { useUserStore } from '@/store/user';
import { ProductGrid, ProductGridSkeleton } from '@/components/shop/ProductCard';
import { Empty, Txt } from '@/components/ui';
import { t } from '@/i18n';
import Screen from '@/components/layout/Screen';

export default function Wishlist() {
  const favorites = useUserStore((state) => state.user?.Fav);
  const key = (favorites ?? []).map(String).join(',');
  const [products, setProducts] = useState<any[] | null>(null);

  useEffect(() => {
    let active = true;
    const ids = key ? key.split(',').reverse() : [];
    (ids.length ? getProductsByIds(ids) : Promise.resolve([]))
      .catch(() => [])
      .then((result: any[]) => active && setProducts(result));
    return () => {
      active = false;
    };
  }, [key]);

  // Hide an item as soon as it is removed, without waiting for the reload.
  const ids = new Set(key.split(','));
  const shown = (products ?? []).filter((p) => ids.has(String(p.id)));

  return (
    <Screen title={t('Wishlist')} back>
      {products === null ? <ProductGridSkeleton /> : shown.length === 0 ? (
        <Empty icon="heart-outline" title={t('Your wishlist is empty')} text={t('Tap the heart on a product to keep it here.')} action={t('Browse products')} onAction={() => router.replace('/Products')} />
      ) : (
        <>
          <Txt muted style={{ marginBottom: 12 }}>{t('Products: {n}', { n: shown.length })}</Txt>
          <ProductGrid items={shown} />
        </>
      )}
    </Screen>
  );
}
