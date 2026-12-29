/** Shared shop rules so every screen computes prices and stock the same way. */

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

export const effectivePriceOf = (price: unknown, discount: unknown): number => {
  const base = Number(price) || 0;
  const percent = Math.min(Math.max(Number(discount) || 0, 0), 100);
  return Math.max(0, Math.floor(base - (base * percent) / 100));
};

export const formatMoney = (value: unknown): string => {
  const amount = Number(value) || 0;
  const [whole, fraction] = String(Math.round(amount * 100) / 100).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `EGP ${fraction ? `${grouped}.${fraction.padEnd(2, '0')}` : grouped}`;
};

/** Products without a stock field are treated as available; an explicit 0 stays 0. */
export const stockOf = (value: unknown): number => {
  if (value === undefined || value === null || value === '') return 100;
  const stock = Number(value);
  return Number.isFinite(stock) ? Math.max(0, stock) : 100;
};

export const maxAllowedFor = (product: { stockQuantity?: unknown; AvilableQuantityBerOeder?: unknown } = {}): number => {
  const stock = stockOf(product.stockQuantity);
  const perOrder = Number(product.AvilableQuantityBerOeder);
  return perOrder > 0 ? Math.min(stock, perOrder) : stock;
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
