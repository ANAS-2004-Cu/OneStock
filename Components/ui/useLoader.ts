import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { showToast } from '../../Backend/Zustand/AppStore';

/** Loads data every time the screen gains focus, and on demand. */
export const useLoader = <T,>(load: () => Promise<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const loader = useRef(load);
  loader.current = load;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loader.current());
    } catch (error: any) {
      showToast(error?.message || 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return { data, loading, reload };
};
