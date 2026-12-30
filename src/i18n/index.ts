/**
 * Arabic and English for the customer screens. The English text is the key:
 * t('Add to cart'), t('Only {n} left', { n: 3 }). Arabic lives in ./ar.ts.
 * The root layout remounts the screens when the language changes, so t() needs no hook.
 */
import { AR, AR_PATTERNS } from './ar';

export type Lang = 'en' | 'ar';

let current: Lang = 'en';

export const setCurrentLang = (lang: Lang) => { current = lang; };
export const isRTL = () => current === 'ar';

/** The language of the phone or browser, used until the customer chooses one. */
export const deviceLang = (): Lang => {
  try {
    const locale = (globalThis as any).navigator?.language || Intl.DateTimeFormat().resolvedOptions().locale;
    return String(locale).toLowerCase().startsWith('ar') ? 'ar' : 'en';
  } catch {
    return 'en';
  }
};

const fill = (text: string, vars: Record<string, unknown>) =>
  text.replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match));

export const t = (text: string, vars: Record<string, unknown> = {}): string => {
  if (current === 'en') return fill(text, vars);
  const known = AR[text];
  if (known) return fill(known, vars);
  // Messages built by the server carry names and numbers inside them.
  for (const [pattern, arabic] of AR_PATTERNS) {
    const match = text.match(pattern);
    if (match) return arabic.replace(/\$(\d)/g, (_, index) => AR[match[Number(index)]] ?? match[Number(index)]);
  }
  return fill(text, vars);
};

/** Locale for dates: Arabic month names with the same digits as the prices. */
export const dateLocale = () => (current === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
