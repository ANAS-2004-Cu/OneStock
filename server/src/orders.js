import { HttpError } from './google.js';
import { effectivePriceOf, lineKey, maxAllowedFor, optionsOf, shippingFor, stockOf } from '../../shared/pricing.ts';
import { applyCoupon, releaseWrites } from './coupons.js';

const MAX_PENDING_ORDERS = 5;
const ID = /^[^/]{1,128}$/;

/** Merges repeated lines (same product, size and colour). */
const parseItems = (items) => {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new HttpError(400, 'Cart is empty or too large');
  const lines = new Map();
  for (const item of items) {
    const productId = String(item?.productId ?? '');
    const quantity = Number(item?.quantity);
    const size = String(item?.size ?? '').trim().slice(0, 40);
    const color = String(item?.color ?? '').trim().slice(0, 40);
    if (!ID.test(productId) || !Number.isInteger(quantity) || quantity < 1) throw new HttpError(400, 'Invalid cart item');
    const key = lineKey({ productId, size, color });
    lines.set(key, { productId, size, color, quantity: (lines.get(key)?.quantity ?? 0) + quantity });
  }
  return [...lines.values()];
};

/** The chosen size or colour, which the product must actually offer. */
const chosen = (offered, value, label, name) => {
  if (!offered.length) return '';
  if (!offered.includes(value)) throw new HttpError(409, `Choose a ${label} for ${name}`);
  return value;
};

const parsePayment = (body) => {
  if (body.paymentMethod === 'CASH') return { paymentMethod: 'CASH', paymentDetails: null, paymentStatus: 'on_delivery' };
  if (body.paymentMethod !== 'TRANSFER') throw new HttpError(400, 'Unknown payment method');
  const receiptUrl = String(body.receiptUrl ?? '');
  const sender = String(body.sender ?? '').trim();
  if (!/^https:\/\/i\.ibb\.co\/[\w\-./%]+$/.test(receiptUrl)) throw new HttpError(400, 'Attach the transfer screenshot');
  if (!sender || sender.length > 80) throw new HttpError(400, 'Enter the number or name you transferred from');
  return { paymentMethod: 'TRANSFER', paymentDetails: { receiptUrl, sender }, paymentStatus: 'awaiting_review' };
};

const storeSettings = async (db) =>
  (await db.list('Manage')).find((d) => d.data.RegionFee || d.data.AvilableRegion)?.data ?? {};

/**
 * Prices a cart from the database: products, stock, shipping and coupon.
 * Used both to preview a coupon and to create the order, so the two cannot disagree.
 */
const quote = async (env, db, claims, body, items, settings, tx) => {
  const uid = claims.sub;
  // Stock and the per-order limit apply to a product as a whole, across its sizes and colours.
  const quantities = new Map();
  for (const item of items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  const ids = [...quantities.keys()];
  const [user, ...found] = await db.getAll([`Users/${uid}`, ...ids.map((id) => `products/${id}`)], tx);
  if (!user) throw new HttpError(403, 'Account not found');
  if (user.isBlocked) throw new HttpError(403, 'This account is blocked');

  // The address and its fee come from the database, never from the request.
  const address = (user.Addresses ?? []).find((a) => a.id === body.addressId);
  if (!address) throw new HttpError(400, 'Choose a delivery address');
  const fees = settings.RegionFee ?? {};
  const regions = settings.AvilableRegion ?? Object.keys(fees);
  if (!regions.includes(address.City)) throw new HttpError(400, `We do not deliver to ${address.City || 'this city'} yet`);

  const writes = [];
  const products = new Map(ids.map((id, index) => [id, found[index]]));
  for (const [productId, quantity] of quantities) {
    const product = products.get(productId);
    if (!product) throw new HttpError(409, 'A product in your cart is no longer available');
    const allowed = maxAllowedFor(product);
    if (quantity > allowed) {
      throw new HttpError(409, allowed > 0 ? `Only ${allowed} of ${product.name} can be ordered` : `${product.name} is out of stock`);
    }
    if (product.stockQuantity !== undefined) {
      writes.push(db.update(`products/${productId}`, { stockQuantity: stockOf(product.stockQuantity) - quantity }));
    }
  }
  const ordered = items.map(({ productId, quantity, size, color }) => {
    const product = products.get(productId);
    const offered = optionsOf(product);
    const finalPrice = effectivePriceOf(product.price, product.discount);
    return {
      productId, quantity, finalPrice, totalItemPrice: finalPrice * quantity,
      size: chosen(offered.sizes, size, 'size', product.name), color: chosen(offered.colors, color, 'color', product.name),
      name: product.name ?? '', description: product.description ?? '', image: product.image ?? '', category: product.category ?? '',
      price: Number(product.price) || 0, discount: Number(product.discount) || 0,
    };
  });
  const subtotal = ordered.reduce((sum, item) => sum + item.totalItemPrice, 0);
  const shippingFee = shippingFor(fees[address.City], subtotal, settings.FreeShippingOver);

  let coupon = null;
  if (body.couponCode) {
    coupon = await applyCoupon(env, db, claims, body.couponCode, {
      items: ordered.map((item) => ({ category: item.category, total: item.totalItemPrice })),
      shippingFee,
      paymentMethod: String(body.paymentMethod ?? ''),
    }, tx);
    writes.push(...coupon.writes);
  }
  const discount = coupon?.discount ?? 0;
  return { address, ordered, writes, subtotal, shippingFee, discount, couponCode: coupon?.code ?? '', total: subtotal + shippingFee - discount };
};

/** What the cart would cost with this code. Nothing is written. */
export const previewOrder = async (env, db, claims, body) => {
  const { subtotal, shippingFee, discount, couponCode, total } = await quote(env, db, claims, body, parseItems(body.items), await storeSettings(db));
  return { subtotal, shippingFee, discount, couponCode, total };
};

export const createOrder = async (env, db, claims, body) => {
  const uid = claims.sub;
  const items = parseItems(body.items);
  const payment = parsePayment(body);
  const settings = await storeSettings(db);

  return db.transaction(async (tx) => {
    const pending = (await db.where('Orders', 'userId', uid, tx)).filter((o) => o.data.status === 'pending');
    if (pending.length >= MAX_PENDING_ORDERS) throw new HttpError(429, 'You have too many pending orders. Contact support.');

    const { address, ordered, writes, subtotal, shippingFee, discount, couponCode, total } = await quote(env, db, claims, body, items, settings, tx);
    if (!(Math.abs(total - Number(body.expectedTotal)) <= 0.01)) throw new HttpError(409, 'Prices have changed, please review your cart');

    const orderId = db.newId();
    writes.push(db.create(`Orders/${orderId}`, {
      userId: uid, OrderedProducts: ordered, addressSnapshot: address, ...payment,
      shippingFee, subtotal, discount, couponCode, total, createdAt: new Date(), status: 'pending',
    }));
    writes.push(db.update(`Users/${uid}`, { Cart: [] }));
    return { writes, result: { orderId, total } };
  });
};

/** Writes that put an order's quantities back in stock. */
export const restockWrites = async (db, orders, tx) => {
  const quantities = new Map();
  for (const item of orders.flatMap((order) => order.OrderedProducts ?? [])) {
    if (item?.productId) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + (Number(item.quantity) || 0));
  }
  const ids = [...quantities.keys()];
  const products = await db.getAll(ids.map((id) => `products/${id}`), tx);
  return ids.flatMap((id, index) => {
    const product = products[index];
    if (!product || product.stockQuantity === undefined) return [];
    return [db.update(`products/${id}`, { stockQuantity: stockOf(product.stockQuantity) + quantities.get(id) })];
  });
};

/** A customer may cancel their own order while it is still pending. */
export const cancelOrder = async (db, uid, body) => {
  const orderId = String(body.orderId ?? '');
  if (!ID.test(orderId)) throw new HttpError(400, 'Invalid order');
  return db.transaction(async (tx) => {
    const order = await db.get(`Orders/${orderId}`, tx);
    if (!order || order.userId !== uid) throw new HttpError(404, 'Order not found');
    if (order.status !== 'pending') throw new HttpError(409, 'This order can no longer be cancelled. Contact support.');
    const writes = [...(await restockWrites(db, [order], tx)), ...(await releaseWrites(db, [order], tx))];
    writes.push(db.update(`Orders/${orderId}`, { status: 'cancelled', updatedAt: new Date() }));
    return { writes, result: { orderId } };
  });
};
