/** Formatting and data helpers of the app. Price and stock rules live in shared/pricing.ts. */
import { effectivePriceOf, maxAllowedFor, stockOf } from '@shared/pricing';
import { isRTL } from '@/i18n';

export { effectivePriceOf, maxAllowedFor, stockOf };

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; color: string; icon: string }> = {
  pending: { label: 'Pending', color: '#f59e0b', icon: 'time-outline' },
  confirmed: { label: 'Confirmed', color: '#3b82f6', icon: 'thumbs-up-outline' },
  shipped: { label: 'Shipped', color: '#8b5cf6', icon: 'car-outline' },
  delivered: { label: 'Delivered', color: '#16a34a', icon: 'checkmark-circle' },
  cancelled: { label: 'Cancelled', color: '#dc2626', icon: 'close-circle' },
};

export const normalizeStatus = (value: unknown): OrderStatus => {
  const status = String(value ?? '').toLowerCase() as OrderStatus;
  return ORDER_STATUSES.includes(status) ? status : 'pending';
};

export const formatMoney = (value: unknown): string => {
  const amount = Number(value) || 0;
  const [whole, fraction] = String(Math.round(amount * 100) / 100).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const number = fraction ? `${grouped}.${fraction.padEnd(2, '0')}` : grouped;
  return isRTL() ? `${number} ج.م` : `EGP ${number}`;
};

/** Fields the product search queries rely on. */
export const searchFieldsFor = (name: string, category: string) => {
  const normalized = name.trim().toLowerCase();
  const words = `${normalized} ${category.trim().toLowerCase()}`.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return { name_search: normalized, search_tokens: Array.from(new Set(words)) };
};

export const usernameKey = (username: string): string => encodeURIComponent(username.trim().toLowerCase());

export interface Category {
  name: string;
  image: string;
}

/** Categories are stored as "name,imageUrl" strings (older data) or objects. */
export const parseCategories = (raw: unknown): Category[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => {
      if (typeof item === 'string') {
        const [name, ...rest] = item.split(',');
        return { name: name.trim(), image: rest.join(',').trim() };
      }
      return { name: String(item?.name ?? '').trim(), image: String(item?.image ?? '').trim() };
    })
    .filter((category) => category.name);
};

export const toDate = (value: any): Date | null => {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
