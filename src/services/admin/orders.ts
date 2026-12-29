import { collection, doc, DocumentSnapshot, orderBy, query, QueryDocumentSnapshot, runTransaction, updateDoc, where } from 'firebase/firestore';
import { normalizeStatus, OrderStatus, toDate } from '@/utils/shop';
import { db } from '../firebase/config';
import { Page, readPage } from './paging';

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
  };
};

/** Newest first. */
export const listOrders = (status: OrderStatus | 'all', cursor: DocumentSnapshot | null = null): Promise<Page<AdminOrder>> => {
  const filter = status === 'all' ? [] : [where('status', '==', status)];
  return readPage(query(collection(db, 'Orders'), ...filter, orderBy('createdAt', 'desc')), cursor, toOrder);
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
