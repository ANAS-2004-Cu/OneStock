import { useWindowDimensions } from 'react-native';
import { useAppStore } from '../Backend/Zustand/AppStore';

// Brand colours are taken from the OneStock logo (blue to orange).
const light = {
  dark: false,
  bg: '#F6F7F9', surface: '#FFFFFF', surfaceAlt: '#EEF1F5', border: '#E3E7ED',
  text: '#14202E', muted: '#617083',
  primary: '#0B7FB0', primarySoft: '#E3F3FA', onPrimary: '#FFFFFF',
  accent: '#F26E16', accentSoft: '#FDEEE2',
  danger: '#D93636', dangerSoft: '#FCEAEA', success: '#16894A', successSoft: '#E4F5EB',
  overlay: 'rgba(12, 20, 30, 0.45)',
};
export type Colors = typeof light;
const dark: Colors = {
  dark: true,
  bg: '#0E131A', surface: '#171E28', surfaceAlt: '#212A36', border: '#2C3644',
  text: '#EDF1F6', muted: '#98A6B8',
  primary: '#35A9DA', primarySoft: '#12303F', onPrimary: '#06141C',
  accent: '#FF8B3D', accentSoft: '#3A2416',
  danger: '#FF6B6B', dangerSoft: '#3A1C1F', success: '#4CC98A', successSoft: '#14301F',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };
export const WIDE_BREAKPOINT = 900;
export const MAX_WIDTH = 1200;

export const useColors = (): Colors => (useAppStore((state) => state.darkMode) ? dark : light);

export const useLayout = () => {
  const { width, height } = useWindowDimensions();
  return { width, height, wide: width >= WIDE_BREAKPOINT };
};
