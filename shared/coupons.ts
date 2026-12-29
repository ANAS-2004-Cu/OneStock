/**
 * Coupon rules. The server decides with `evaluateCoupon`; the app only uses the types and labels.
 * Stored in Firestore as coupons/{CODE}. Times are milliseconds since 1970; 0 / empty means "no limit".
 */
export type CouponType = 'percent' | 'fixed' | 'shipping';

/** Who may use it. */
export type CouponAudience =
  | 'all'
  | 'first_order' // has no earlier order that was not cancelled
  | 'new_users' // registered less than `audienceValue` days ago
  | 'loyal' // has at least `audienceValue` delivered orders
  | 'inactive' // ordered before, but not in the last `audienceValue` days
  | 'specific'; // one of `emails`

export interface Coupon {
  code: string;
  description: string;
  type: CouponType;
  /** Percent (1-100) or amount in EGP. Unused for free shipping. */
  value: number;
  maxDiscount: number;
  minSubtotal: number;
  startsAt: number;
  endsAt: number;
  active: boolean;
  /** Listed for eligible customers under "My coupons". */
  isPublic: boolean;
  usageLimit: number;
  perUserLimit: number;
  usedCount: number;
  audience: CouponAudience;
  audienceValue: number;
  emails: string[];
  /** Discount counts only products of these categories. */
  categories: string[];
  /** Empty means any payment method. */
  paymentMethod: '' | 'CASH' | 'TRANSFER';
}

export interface CouponContext {
  now: number;
  items: { category: string; total: number }[];
  shippingFee: number;
  paymentMethod: string;
  /** From the sign-in token, not from the editable profile. */
  email: string;
  userCreatedAt: number;
  orders: { status: string; createdAt: number }[];
  usedByUser: number;
}

export const COUPON_CODE = /^[A-Z0-9_-]{3,24}$/;
export const normalizeCode = (code: unknown): string => String(code ?? '').trim().toUpperCase();

const DAY = 86_400_000;

/** Why this customer cannot use the coupon at all (cart aside), or null when they can. */
export const userRejection = (coupon: Coupon, context: Omit<CouponContext, 'items' | 'shippingFee' | 'paymentMethod'>): string | null => {
  const { now, orders, email, userCreatedAt, usedByUser } = context;
  if (!coupon.active) return 'This code is not available';
  if (coupon.startsAt && now < coupon.startsAt) return 'This code is not active yet';
  if (coupon.endsAt && now > coupon.endsAt) return 'This code has expired';
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return 'This code has been fully used';
  if (coupon.perUserLimit && usedByUser >= coupon.perUserLimit) return 'You have already used this code';

  const placed = orders.filter((order) => order.status !== 'cancelled');
  const days = coupon.audienceValue;
  switch (coupon.audience) {
    case 'first_order':
      return placed.length ? 'This code is for your first order only' : null;
    case 'new_users':
      return now - userCreatedAt > days * DAY ? `This code is for accounts newer than ${days} days` : null;
    case 'loyal':
      return orders.filter((o) => o.status === 'delivered').length < days ? `This code needs ${days} delivered orders` : null;
    case 'inactive':
      return !placed.length || now - Math.max(...placed.map((o) => o.createdAt)) < days * DAY
        ? 'This code is not available for your account' : null;
    case 'specific':
      return coupon.emails.some((e) => e.toLowerCase() === email.toLowerCase()) ? null : 'This code is not available for your account';
    default:
      return null;
  }
};

export type CouponResult =
  | { ok: true; discount: number }
  | { ok: false; reason: string };

export const evaluateCoupon = (coupon: Coupon, context: CouponContext): CouponResult => {
  const rejected = userRejection(coupon, context);
  if (rejected) return { ok: false, reason: rejected };
  if (coupon.paymentMethod && coupon.paymentMethod !== context.paymentMethod) {
    return { ok: false, reason: coupon.paymentMethod === 'CASH' ? 'This code is for cash on delivery' : 'This code is for payment by transfer' };
  }
  const subtotal = context.items.reduce((sum, item) => sum + item.total, 0);
  if (subtotal < coupon.minSubtotal) return { ok: false, reason: `Add EGP ${coupon.minSubtotal - subtotal} more to use this code` };

  const eligible = coupon.categories.length
    ? context.items.filter((item) => coupon.categories.includes(item.category)).reduce((sum, item) => sum + item.total, 0)
    : subtotal;
  if (!eligible) return { ok: false, reason: `This code is for ${coupon.categories.join(', ')} only` };

  let discount = coupon.type === 'shipping' ? context.shippingFee
    : coupon.type === 'percent' ? Math.floor((eligible * coupon.value) / 100)
      : Math.min(coupon.value, eligible);
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  return discount > 0 ? { ok: true, discount } : { ok: false, reason: 'This code gives no discount on this order' };
};

/** "20% off (up to EGP 100)", shown to customers and admins. */
export const couponTitle = (coupon: Pick<Coupon, 'type' | 'value' | 'maxDiscount'>): string => {
  const cap = coupon.maxDiscount ? ` (up to EGP ${coupon.maxDiscount})` : '';
  if (coupon.type === 'shipping') return `Free shipping${cap}`;
  return coupon.type === 'percent' ? `${coupon.value}% off${cap}` : `EGP ${coupon.value} off`;
};

export const couponConditions = (coupon: Coupon): string[] => {
  const audience: Record<CouponAudience, string> = {
    all: '',
    first_order: 'First order only',
    new_users: `Accounts newer than ${coupon.audienceValue} days`,
    loyal: `After ${coupon.audienceValue} delivered orders`,
    inactive: `If you have not ordered for ${coupon.audienceValue} days`,
    specific: 'Only for you',
  };
  return [
    audience[coupon.audience],
    coupon.minSubtotal ? `Orders over EGP ${coupon.minSubtotal}` : '',
    coupon.categories.length ? `On ${coupon.categories.join(', ')}` : '',
    coupon.paymentMethod === 'CASH' ? 'Cash on delivery' : coupon.paymentMethod === 'TRANSFER' ? 'Payment by transfer' : '',
    coupon.endsAt ? `Until ${new Date(coupon.endsAt).toLocaleDateString('en-GB')}` : '',
  ].filter(Boolean);
};
