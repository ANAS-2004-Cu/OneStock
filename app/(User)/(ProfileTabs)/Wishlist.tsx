import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { getProductsByIds } from '../../../Backend/Firebase/DBAPI';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { ProductGrid } from '../../../Components/shop/ProductCard';
import { Empty, Loader, Txt } from '../../../Components/ui';
import Screen from '../../../Components/ui/Screen';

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
    <Screen title="Wishlist" back>
      {products === null ? <Loader /> : shown.length === 0 ? (
        <Empty icon="heart-outline" title="Your wishlist is empty" text="Tap the heart on a product to keep it here." action="Explore products" onAction={() => router.replace('/Products')} />
      ) : (
        <>
          <Txt muted style={{ marginBottom: 12 }}>{shown.length} saved {shown.length === 1 ? 'product' : 'products'}</Txt>
          <ProductGrid items={shown} />
        </>
      )}
    </Screen>
  );
}
