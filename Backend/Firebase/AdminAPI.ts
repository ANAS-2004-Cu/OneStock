import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { effectivePriceOf, normalizeStatus, OrderStatus, searchFieldsFor, toDate, usernameKey } from '../utils/shop';
import { db } from './MAINAPI';

export interface AdminProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
  price: number;
  discount: number;
  stockQuantity?: number;
  AvilableQuantityBerOeder?: number;
}

export type ProductInput = Omit<AdminProduct, 'id'>;

export interface AdminOrder {
  id: string;
  userId: string;
  status: OrderStatus;
  createdAt: Date | null;
  total: number;
  subtotal: number;
  shippingFee: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentDetails: { receiptUrl?: string; sender?: string } | null;
  addressSnapshot: Record<string, any> | null;
  OrderedProducts: any[];
}

export interface AdminUser {
  id: string;
  username?: string;
  fullname?: string;
  email?: string;
  phone?: string;
  image?: string;
  isAdmin?: boolean;
  isBlocked?: boolean;
}

export const listProducts = async (): Promise<AdminProduct[]> => {
  const snapshot = await getDocs(collection(db, 'products'));
  return snapshot.docs
    .map((d) => {
      const data = d.data();
      return {
        ...data,
        id: d.id,
        name: String(data.name ?? ''),
        description: String(data.description ?? ''),
        category: String(data.category ?? ''),
        image: String(data.image ?? ''),
        price: Number(data.price) || 0,
        discount: Number(data.discount) || 0,
      } as AdminProduct;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};

export const getAdminProduct = async (id: string): Promise<AdminProduct | null> => {
  const snapshot = await getDoc(doc(db, 'products', id));
  return snapshot.exists() ? ({ ...snapshot.data(), id: snapshot.id } as AdminProduct) : null;
};

const productRecord = (input: ProductInput) => ({
  ...input,
  effectivePrice: effectivePriceOf(input.price, input.discount),
  ...searchFieldsFor(input.name, input.category),
});

export const saveProduct = async (id: string | null, input: ProductInput, adminEmail: string) => {
  if (id) {
    await updateDoc(doc(db, 'products', id), { ...productRecord(input), updatedAt: new Date() });
  } else {
    await addDoc(collection(db, 'products'), { ...productRecord(input), addedBy: adminEmail, createdAt: new Date() });
  }
};

export const deleteProduct = (id: string) => deleteDoc(doc(db, 'products', id));

export const listOrders = async (): Promise<AdminOrder[]> => {
  const snapshot = await getDocs(collection(db, 'Orders'));
  return snapshot.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        status: normalizeStatus(data.status),
        createdAt: toDate(data.createdAt),
        total: Number(data.total ?? data.orderTotal) || 0,
        subtotal: Number(data.subtotal) || 0,
        shippingFee: Number(data.shippingFee) || 0,
        paymentMethod: String(data.paymentMethod ?? 'CASH'),
        paymentStatus: String(data.paymentStatus ?? ''),
        paymentDetails: data.paymentDetails ?? null,
        addressSnapshot: data.addressSnapshot ?? null,
        OrderedProducts: Array.isArray(data.OrderedProducts) ? data.OrderedProducts : [],
      };
    })
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
};

/** Changes an order's status. Cancelling returns the ordered quantities to stock. */
export const setOrderStatus = async (orderId: string, status: OrderStatus): Promise<void> => {
  await runTransaction(db, async (transaction) => {
    const orderRef = doc(db, 'Orders', orderId);
    const order = (await transaction.get(orderRef)).data();
    if (!order) throw new Error('Order not found');
    if (normalizeStatus(order.status) === 'cancelled') {
      throw new Error('A cancelled order cannot be reopened');
    }

    const restock: { ref: ReturnType<typeof doc>; stock: number }[] = [];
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
          restock.push({ ref, stock: (Number(product.stockQuantity) || 0) + quantity });
        }
      }
    }

    restock.forEach(({ ref, stock }) => transaction.update(ref, { stockQuantity: stock }));
    transaction.update(orderRef, { status, updatedAt: new Date() });
  });
};

export const confirmPayment = (orderId: string) => updateDoc(doc(db, 'Orders', orderId), { paymentStatus: 'paid' });

export const listUsers = async (): Promise<AdminUser[]> => {
  const snapshot = await getDocs(collection(db, 'Users'));
  return snapshot.docs
    .map((d) => ({ ...d.data(), id: d.id }) as AdminUser)
    .sort((a, b) => String(a.username ?? a.email ?? '').localeCompare(String(b.username ?? b.email ?? '')));
};

export const setUserFlags = (id: string, flags: { isAdmin?: boolean; isBlocked?: boolean }) =>
  updateDoc(doc(db, 'Users', id), flags);

export interface Banner {
  img: string;
  action: 'offer' | 'navigate' | 'search';
  content: string;
  id: string;
  SearchKey: string;
}

export interface StoreConfig {
  homeId: string;
  settingsId: string;
  home: Record<string, any>;
  settings: Record<string, any>;
}

export const getStoreConfig = async (): Promise<StoreConfig> => {
  const snapshot = await getDocs(collection(db, 'Manage'));
  const docs = snapshot.docs;
  const home = docs.find((d) => d.data().Ad || d.data().TopSelling || d.data().NewArrival) ?? docs[0];
  const settings = docs.find((d) => d.data().AvilableCategory || d.data().RegionFee || d.data().AvilableRegion) ?? docs[1];
  return {
    homeId: home?.id ?? 'home',
    settingsId: settings?.id ?? 'settings',
    home: home?.data() ?? {},
    settings: settings?.data() ?? {},
  };
};

/** Replaces only the given top-level fields of a Manage document. */
export const saveStoreFields = (docId: string, fields: Record<string, any>) =>
  setDoc(doc(db, 'Manage', docId), fields, { mergeFields: Object.keys(fields) });

/**
 * Fills fields that older documents are missing (price sorting, search, username reservations).
 * Safe to run more than once.
 */
export const repairData = async (): Promise<{ products: number; usernames: number }> => {
  const writes: { ref: ReturnType<typeof doc>; data: Record<string, any> }[] = [];

  const products = await getDocs(collection(db, 'products'));
  products.docs.forEach((d) => {
    const data = d.data();
    writes.push({
      ref: d.ref,
      data: {
        effectivePrice: effectivePriceOf(data.price, data.discount),
        ...searchFieldsFor(String(data.name ?? ''), String(data.category ?? '')),
      },
    });
  });

  const users = await getDocs(collection(db, 'Users'));
  let usernames = 0;
  users.docs.forEach((d) => {
    const username = d.data().username;
    if (!username) return;
    usernames += 1;
    writes.push({ ref: doc(db, 'usernames', usernameKey(String(username))), data: { uid: d.id } });
  });

  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach(({ ref, data }) => batch.set(ref, data, { merge: true }));
    await batch.commit();
  }

  return { products: products.size, usernames };
};
