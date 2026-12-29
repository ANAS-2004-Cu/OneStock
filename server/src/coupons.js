import { COUPON_CODE, couponConditions, couponTitle, evaluateCoupon, normalizeCode, userRejection } from '../../shared/coupons.ts';
import { accountCreatedAt, HttpError } from './google.js';

const couponUsePath = (code, uid) => `couponUses/${code}__${uid}`;

const millis = (value) => (value ? new Date(value).getTime() || 0 : 0);

/** What the coupon rules need to know about the customer. `tx` makes the reads part of the order. */
const customerContext = async (env, db, claims, tx) => ({
  now: Date.now(),
  email: String(claims.email ?? ''),
  userCreatedAt: await accountCreatedAt(env, claims.sub),
  orders: (await db.where('Orders', 'userId', claims.sub, tx)).map(({ data }) => ({
    status: String(data.status ?? '').toLowerCase(),
    createdAt: millis(data.createdAt),
  })),
});

const withDefaults = (code, data) => ({
  description: '', value: 0, maxDiscount: 0, minSubtotal: 0, startsAt: 0, endsAt: 0, active: false, isPublic: false,
  usageLimit: 0, perUserLimit: 0, usedCount: 0, audience: 'all', audienceValue: 0, emails: [], categories: [], paymentMethod: '',
  ...data, code,
});

/**
 * Checks a code against a priced cart. Returns the discount and the writes that record its use.
 */
export const applyCoupon = async (env, db, claims, rawCode, cart, tx) => {
  const code = normalizeCode(rawCode);
  const [data, use] = COUPON_CODE.test(code) ? await db.getAll([`coupons/${code}`, couponUsePath(code, claims.sub)], tx) : [null, null];
  if (!data) throw new HttpError(404, 'This code does not exist');
  const coupon = withDefaults(code, data);
  const usedByUser = Number(use?.count) || 0;
  const result = evaluateCoupon(coupon, { ...(await customerContext(env, db, claims, tx)), ...cart, usedByUser });
  if (!result.ok) throw new HttpError(409, result.reason);

  const writes = [db.update(`coupons/${code}`, { usedCount: coupon.usedCount + 1 })];
  const record = { code, uid: claims.sub, count: usedByUser + 1 };
  writes.push(use ? db.update(couponUsePath(code, claims.sub), record) : db.create(couponUsePath(code, claims.sub), record));
  return { code, discount: result.discount, writes };
};

/** Writes that give coupon uses back when pending orders are cancelled. */
export const releaseWrites = async (db, orders, tx) => {
  const counts = new Map();
  for (const order of orders) {
    if (!order.couponCode) continue;
    const key = `${order.couponCode} ${order.userId}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const writes = [];
  const perCoupon = new Map();
  for (const [key, count] of counts) {
    const [code, uid] = key.split(' ');
    const use = await db.get(couponUsePath(code, uid), tx);
    if (use) writes.push(db.update(couponUsePath(code, uid), { count: Math.max(0, use.count - count) }));
    perCoupon.set(code, (perCoupon.get(code) ?? 0) + count);
  }
  for (const [code, count] of perCoupon) {
    const coupon = await db.get(`coupons/${code}`, tx);
    if (coupon) writes.push(db.update(`coupons/${code}`, { usedCount: Math.max(0, (coupon.usedCount || 0) - count) }));
  }
  return writes;
};

/** Public coupons this customer can use now, plus those made specifically for them. */
export const myCoupons = async (env, db, claims) => {
  const coupons = (await db.list('coupons')).map(({ id, data }) => withDefaults(id, data));
  const visible = coupons.filter((c) => c.active && (c.isPublic || c.audience === 'specific'));
  if (!visible.length) return { coupons: [] };
  const [context, uses] = await Promise.all([customerContext(env, db, claims), db.where('couponUses', 'uid', claims.sub)]);
  const used = new Map(uses.map(({ data }) => [data.code, data.count]));
  return {
    coupons: visible
      .filter((c) => !userRejection(c, { ...context, usedByUser: used.get(c.code) ?? 0 }))
      .map((c) => ({ code: c.code, title: couponTitle(c), description: c.description, conditions: couponConditions(c) })),
  };
};
