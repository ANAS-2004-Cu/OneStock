import { collection, getAggregateFromServer, getCountFromServer, getDocs, limit, orderBy, query, sum, where } from 'firebase/firestore';
import { ORDER_STATUSES, OrderStatus } from '@/utils/shop';
import { db } from '../firebase/config';

export const LOW_STOCK = 5;

/** Totals are computed by Firestore (one read per 1000 documents), not by downloading them. */
export const getDashboard = async () => {
  const orders = collection(db, 'Orders');
  const [counts, revenue, products, users, low] = await Promise.all([
    Promise.all(ORDER_STATUSES.map((status) => getCountFromServer(query(orders, where('status', '==', status))))),
    getAggregateFromServer(query(orders, where('status', '==', 'delivered')), { total: sum('total') }),
    getCountFromServer(collection(db, 'products')),
    getCountFromServer(collection(db, 'Users')),
    getDocs(query(collection(db, 'products'), where('stockQuantity', '<=', LOW_STOCK), orderBy('stockQuantity'), limit(10))),
  ]);
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((status, i) => [status, counts[i].data().count])) as Record<OrderStatus, number>;
  return {
    byStatus,
    orders: Object.values(byStatus).reduce((a, b) => a + b, 0),
    revenue: revenue.data().total,
    products: products.data().count,
    users: users.data().count,
    lowStock: low.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? ''), stock: Number(d.data().stockQuantity) || 0 })),
  };
};
