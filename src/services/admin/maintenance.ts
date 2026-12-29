import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { effectivePriceOf, normalizeStatus, searchFieldsFor, usernameKey } from '@/utils/shop';
import { db } from '../firebase/config';

/**
 * Fills fields that older documents are missing (price sorting, search, order status and total,
 * username reservations). Reads every document, so run it once, not routinely.
 */
export const repairData = async () => {
  const writes: { ref: ReturnType<typeof doc>; data: Record<string, any> }[] = [];
  const [products, users, orders] = await Promise.all(['products', 'Users', 'Orders'].map((name) => getDocs(collection(db, name))));

  products.docs.forEach((d) => {
    const data = d.data();
    writes.push({
      ref: d.ref,
      data: { effectivePrice: effectivePriceOf(data.price, data.discount), ...searchFieldsFor(String(data.name ?? ''), String(data.category ?? '')) },
    });
  });
  users.docs.forEach((d) => {
    const username = d.data().username;
    if (username) writes.push({ ref: doc(db, 'usernames', usernameKey(String(username))), data: { uid: d.id } });
  });
  // The dashboard counts by exact status and sums `total`.
  orders.docs.forEach((d) => {
    const data = d.data();
    writes.push({ ref: d.ref, data: { status: normalizeStatus(data.status), total: Number(data.total ?? data.orderTotal) || 0 } });
  });

  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach(({ ref, data }) => batch.set(ref, data, { merge: true }));
    await batch.commit();
  }
  return { products: products.size, users: users.size, orders: orders.size };
};
