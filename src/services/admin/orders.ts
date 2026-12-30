import { collection, doc, documentId, DocumentSnapshot, getDoc, getDocs, limit, orderBy, query, QueryConstraint, QueryDocumentSnapshot, runTransaction, updateDoc, where } from 'firebase/firestore';
import { normalizeStatus, OrderStatus, toDate } from '@/utils/shop';
import { db } from '../firebase/config';
import { Page, PAGE_SIZE, readPage } from './paging';
import { listUsers } from './users';

export interface AdminOrder {
  id: string;
  userId: string;
  status: OrderStatus;
  createdAt: Date | null;
  total: number;
  subtotal: number;
  shippingFee: number;
  discount: number;
  couponCode: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentDetails: { receiptUrl?: string; sender?: string } | null;
  addressSnapshot: Record<string, any> | null;
  OrderedProducts: any[];
  /** The account that placed it (may differ from the name on the address). */
  account: { email: string; username: string } | null;
}

const toOrder = (d: QueryDocumentSnapshot): AdminOrder => {
  const data = d.data();
  return {
    id: d.id,
    userId: String(data.userId ?? ''),
    status: normalizeStatus(data.status),
    createdAt: toDate(data.createdAt),
    total: Number(data.total ?? data.orderTotal) || 0,
    subtotal: Number(data.subtotal) || 0,
    shippingFee: Number(data.shippingFee) || 0,
    discount: Number(data.discount) || 0,
    couponCode: String(data.couponCode ?? ''),
    paymentMethod: String(data.paymentMethod ?? 'CASH'),
    paymentStatus: String(data.paymentStatus ?? ''),
    paymentDetails: data.paymentDetails ?? null,
    addressSnapshot: data.addressSnapshot ?? null,
    OrderedProducts: Array.isArray(data.OrderedProducts) ? data.OrderedProducts : [],
    account: null,
  };
};

const readOnce = () => {
  const cache = new Map<string, Promise<Record<string, any> | undefined>>();
  return (path: string) => {
    if (!cache.has(path)) cache.set(path, getDoc(doc(db, path)).then((d) => d.data()).catch(() => undefined));
    return cache.get(path)!;
  };
};

/** Adds the account of each order, and names or images that old orders did not store. */
const describe = async (orders: AdminOrder[]): Promise<AdminOrder[]> => {
  const read = readOnce();
  return Promise.all(orders.map(async (order) => {
    const user = order.userId ? await read(`Users/${order.userId}`) : undefined;
    const OrderedProducts = await Promise.all(order.OrderedProducts.map(async (item) => {
      if ((item?.name && item?.image) || !item?.productId) return item;
      const product = await read(`products/${item.productId}`);
      return { ...item, name: item.name || product?.name, image: item.image || product?.image };
    }));
    return { ...order, OrderedProducts, account: user ? { email: user.email ?? '', username: user.username ?? '' } : null };
  }));
};

/** Newest first. */
export const listOrders = async (status: OrderStatus | 'all', cursor: DocumentSnapshot | null = null): Promise<Page<AdminOrder>> => {
  const filter = status === 'all' ? [] : [where('status', '==', status)];
  const page = await readPage(query(collection(db, 'Orders'), ...filter, orderBy('createdAt', 'desc')), cursor, toOrder);
  return { ...page, items: await describe(page.items) };
};

/**
 * Orders matching the start of an order number, phone or customer name, or belonging to
 * an account whose email or username starts with the text.
 */
export const searchOrders = async (search: string, status: OrderStatus | 'all'): Promise<Page<AdminOrder>> => {
  const text = search.trim().replace(/^#/, '');
  const run = (...constraints: QueryConstraint[]) => getDocs(query(collection(db, 'Orders'), ...constraints, limit(PAGE_SIZE)));
  const startsWith = (field: string | ReturnType<typeof documentId>, value: string) =>
    run(where(field, '>=', value), where(field, '<=', `${value}\uf8ff`));

  // Names are matched as stored, so try the usual capitalisations.
  const names = new Set([text, text.toLowerCase(), text.replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())]);
  const queries = [...names].map((name) => startsWith('addressSnapshot.FullName', name));
  if (/^\+?\d+$/.test(text)) queries.push(startsWith('addressSnapshot.Phone', text));
  if (/^[A-Za-z0-9]{4,}$/.test(text)) queries.push(startsWith(documentId(), text));
  const users = (await listUsers(text)).items.slice(0, 30).map((user) => user.id);
  if (users.length) queries.push(run(where('userId', 'in', users)));

  const found = new Map((await Promise.all(queries)).flatMap((r) => r.docs).map((d) => [d.id, toOrder(d)]));
  const items = [...found.values()]
    .filter((order) => status === 'all' || order.status === status)
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  return { items: await describe(items), cursor: null };
};

/** Changes an order's status. Cancelling returns the stock and the coupon use. */
export const setOrderStatus = async (orderId: string, status: OrderStatus): Promise<void> => {
  await runTransaction(db, async (transaction) => {
    const orderRef = doc(db, 'Orders', orderId);
    const order = (await transaction.get(orderRef)).data();
    if (!order) throw new Error('Order not found');
    if (normalizeStatus(order.status) === 'cancelled') throw new Error('A cancelled order cannot be reopened');

    const writes: (() => void)[] = [];
    if (status === 'cancelled') {
      const quantities = new Map<string, number>();
      for (const item of order.OrderedProducts ?? []) {
        if (!item?.productId) continue;
        quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + (Number(item.quantity) || 0));
      }
      for (const [productId, quantity] of quantities) {
        const ref = doc(db, 'products', productId);
        const product = (await transaction.get(ref)).data();
        if (product && product.stockQuantity !== undefined) {
          writes.push(() => transaction.update(ref, { stockQuantity: (Number(product.stockQuantity) || 0) + quantity }));
        }
      }
      if (order.couponCode) {
        const couponRef = doc(db, 'coupons', order.couponCode);
        const useRef = doc(db, 'couponUses', `${order.couponCode}__${order.userId}`);
        const coupon = (await transaction.get(couponRef)).data();
        const use = (await transaction.get(useRef)).data();
        if (coupon) writes.push(() => transaction.update(couponRef, { usedCount: Math.max(0, (Number(coupon.usedCount) || 0) - 1) }));
        if (use) writes.push(() => transaction.update(useRef, { count: Math.max(0, (Number(use.count) || 0) - 1) }));
      }
    }

    writes.forEach((write) => write());
    transaction.update(orderRef, { status, updatedAt: new Date() });
  });
};

export const confirmPayment = (orderId: string) => updateDoc(doc(db, 'Orders', orderId), { paymentStatus: 'paid' });
