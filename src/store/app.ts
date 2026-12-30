import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { deviceLang, Lang, setCurrentLang, t } from '@/i18n';
import { applyDirection } from '@/i18n/direction';
import { fetchManageDocs } from '@/services/firebase/store';
import { Category, parseCategories } from '@/utils/shop';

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
  /** Orders of at least this much ship free; 0 turns it off. */
  freeShippingOver: number;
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
  lang: Lang;
  toast: { message: string; type: ToastType; key: number; action?: ToastAction } | null;
  dialog: DialogRequest | null;
  setDarkMode: (value: boolean) => void;
  setLang: (lang: Lang) => Promise<void>;
  loadTheme: () => Promise<void>;
  loadStore: () => Promise<void>;
}

const emptyStore: StoreInfo = { banners: [], topSelling: [], newArrival: [], categories: [], regions: [], regionFees: {}, payment: { instapay: '', wallet: '' }, freeShippingOver: 0 };

const ids = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export const useAppStore = create<AppState>()((set) => ({
  darkMode: false,
  store: emptyStore,
  lang: 'en',
  toast: null,
  dialog: null,
  setDarkMode: (darkMode) => {
    set({ darkMode });
    AsyncStorage.setItem('ThemeMode', darkMode ? '2' : '1').catch(() => {});
  },
  setLang: async (lang) => {
    setCurrentLang(lang);
    set({ lang });
    await AsyncStorage.setItem('Language', lang).catch(() => {});
    if (!(await applyDirection(lang === 'ar'))) showToast('Restart the app to finish changing the language', 'error');
  },
  /** The saved look and language. */
  loadTheme: async () => {
    const [mode, saved] = await Promise.all(['ThemeMode', 'Language'].map((key) => AsyncStorage.getItem(key).catch(() => null)));
    const lang: Lang = saved === 'ar' || saved === 'en' ? saved : deviceLang();
    setCurrentLang(lang);
    set({ darkMode: mode === '2', lang });
    await applyDirection(lang === 'ar').catch(() => {});
  },
  loadStore: async () => {
    const result: any = await fetchManageDocs();
    if (!result.success) throw new Error(result.error);
    const home = result.home ?? {};
    const settings = result.settings ?? {};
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
        freeShippingOver: Number(settings.FreeShippingOver) || 0,
      },
    });
  },
}));

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export interface ToastAction {
  label: string;
  onPress: () => void;
}

export const hideToast = () => useAppStore.setState({ toast: null });

/** `message` is translated here, so callers pass the English text. */
export const showToast = (message: string, type: ToastType = 'success', action?: ToastAction) => {
  clearTimeout(toastTimer);
  useAppStore.setState({ toast: { message: t(message), type, key: Date.now(), action } });
  toastTimer = setTimeout(hideToast, action ? 5000 : 3000);
};

/** Cross-platform replacement for Alert.alert, which does nothing on the web. */
export const askConfirm = (dialog: DialogRequest) => useAppStore.setState({ dialog });
export const closeDialog = () => useAppStore.setState({ dialog: null });
