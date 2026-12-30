import { useEffect, useState } from 'react';

/** The value once it has stopped changing, so a search does not query on every key press. */
export const useDebounced = <T,>(value: T, delay = 350): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
};
