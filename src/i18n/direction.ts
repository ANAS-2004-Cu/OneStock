import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { I18nManager, Platform } from 'react-native';

const TRIED = 'DirectionReload';

/**
 * Makes the layout follow the language. The web flips at once; phones need the app
 * to restart, which is tried once. Returns false when the customer must restart it.
 */
export const applyDirection = async (rtl: boolean): Promise<boolean> => {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = rtl ? 'ar' : 'en';
    }
    return true;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  if (I18nManager.isRTL === rtl) {
    await AsyncStorage.removeItem(TRIED);
    return true;
  }
  if ((await AsyncStorage.getItem(TRIED)) === String(rtl)) return false;
  await AsyncStorage.setItem(TRIED, String(rtl));
  try {
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
};
