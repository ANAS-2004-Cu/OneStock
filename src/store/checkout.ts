import { create } from 'zustand';

/** The order waiting for payment. Kept in memory so the address never appears in a URL. */
export const useCheckoutStore = create<{ payload: any | null }>()(() => ({ payload: null }));
