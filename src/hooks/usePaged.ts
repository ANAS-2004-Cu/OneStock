import { DocumentSnapshot } from 'firebase/firestore';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { showToast } from '@/store/app';
import { Page } from '@/services/admin/paging';

/** A list loaded one page at a time. Reloads on focus and when `key` (filter or search) changes. */
export const usePaged = <T,>(key: string, load: (cursor: DocumentSnapshot | null) => Promise<Page<T>>) => {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const loader = useRef(load);
  loader.current = load;
  const version = useRef(0);

  const fetchPage = useCallback(async (after: DocumentSnapshot | null) => {
    const current = after ? version.current : ++version.current;
    setLoading(true);
    try {
      const page = await loader.current(after);
      if (current !== version.current) return;
      setItems((list) => (after ? [...list, ...page.items] : page.items));
      setCursor(page.cursor);
    } catch (error: any) {
      showToast(error?.message || 'Failed to load data', 'error');
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, []);

  const reload = useCallback(() => fetchPage(null), [fetchPage]);
  // `key` is listed so a new filter or search reloads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { reload(); }, [reload, key]));
  // `setItems` lets a screen show a change before the database confirms it.
  return { items, setItems, loading, reload, hasMore: Boolean(cursor), more: () => fetchPage(cursor) };
};
