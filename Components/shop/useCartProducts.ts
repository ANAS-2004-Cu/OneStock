import { useEffect, useMemo, useState } from 'react';
import { getProductsByIds } from '../../Backend/Firebase/DBAPI';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { effectivePriceOf } from '../../Backend/utils/shop';
import { cartEntriesOf } from './useShop';

/** The cart joined with the current product documents. */
export const useCartProducts = () => {
  const cart = useUserStore((state) => state.user?.Cart);
  const entries = useMemo(() => cartEntriesOf(cart), [cart]);
  const key = entries.map((e) => e.productId).sort().join(',');
  const [products, setProducts] = useState<any[]>([]);
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    let active = true;
    const ids = key ? key.split(',') : [];
    (ids.length ? getProductsByIds(ids) : Promise.resolve([]))
      .catch(() => [])
      .then((result: any[]) => {
        if (!active) return;
        setProducts(result);
        setLoadedKey(key);
      });
    return () => {
      active = false;
    };
  }, [key]);

  const items = useMemo(() => {
    const byId = new Map(products.map((p) => [String(p.id), p]));
    // Entries appear once their product has loaded at least once.
    return entries
      .filter((entry) => loadedKey === key || byId.has(entry.productId))
      .map((entry) => ({ ...entry, product: (byId.get(entry.productId) ?? {}) as any }));
  }, [entries, products, loadedKey, key]);

  const subtotal = items.reduce((sum, it) => sum + effectivePriceOf(it.product.price, it.product.discount) * it.quantity, 0);

  return { items, loading: loadedKey !== key, subtotal };
};
