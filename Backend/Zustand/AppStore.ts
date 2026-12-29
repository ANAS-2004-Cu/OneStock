import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { fetchManageDocs } from '../Firebase/DBAPI';
import { Category, parseCategories } from '../utils/shop';

export interface Banner {
  img?: string;
  action?: string;
  id?: string;
  SearchKey?: string;
  content?: string;
}

export interface StoreInfo {
  banners: Banner[];
  topSelling: string[];
  newArrival: string[];
  categories: Category[];
  regions: string[];
  regionFees: Record<string, number>;
  /** Accounts customers can transfer to; empty when not offered. */
  payment: { instapay: string; wallet: string };
}

export type ToastType = 'success' | 'error';

export interface DialogRequest {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface AppState {
  darkMode: boolean;
  store: StoreInfo;
  toast: { message: string; type: ToastType; key: number } | null;
  dialog: DialogRequest | null;
  setDarkMode: (value: boolean) => void;
  loadTheme: () => Promise<void>;
  loadStore: () => Promise<void>;
}

const emptyStore: StoreInfo = { banners: [], topSelling: [], newArrival: [], categories: [], regions: [], regionFees: {}, payment: { instapay: '', wallet: '' } };

const ids = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export const useAppStore = create<AppState>()((set) => ({
  darkMode: false,
  store: emptyStore,
  toast: null,
  dialog: null,
  setDarkMode: (darkMode) => {
    set({ darkMode });
    AsyncStorage.setItem('ThemeMode', darkMode ? '2' : '1').catch(() => {});
  },
  loadTheme: async () => {
    const mode = await AsyncStorage.getItem('ThemeMode').catch(() => null);
    set({ darkMode: mode === '2' });
  },
  loadStore: async () => {
    const result: any = await fetchManageDocs();
    if (!result.success) throw new Error(result.error);
    const home = result.UpadtingManageDocs ?? {};
    const settings = result.unUpadtingManageDocs ?? {};
    const regionFees: Record<string, number> = settings.RegionFee ?? {};
    set({
      store: {
        banners: Array.isArray(home.Ad) ? home.Ad : [],
        topSelling: ids(home.TopSelling),
        newArrival: ids(home.NewArrival),
        categories: parseCategories(settings.AvilableCategory),
        regions: Array.isArray(settings.AvilableRegion) ? settings.AvilableRegion.map(String) : Object.keys(regionFees),
        regionFees,
        payment: { instapay: String(settings.Payment?.instapay ?? ''), wallet: String(settings.Payment?.wallet ?? '') },
      },
    });
  },
}));

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const showToast = (message: string, type: ToastType = 'success') => {
  clearTimeout(toastTimer);
  useAppStore.setState({ toast: { message, type, key: Date.now() } });
  toastTimer = setTimeout(() => useAppStore.setState({ toast: null }), 3000);
};

/** Cross-platform replacement for Alert.alert, which does nothing on the web. */
export const askConfirm = (dialog: DialogRequest) => useAppStore.setState({ dialog });
export const closeDialog = () => useAppStore.setState({ dialog: null });
