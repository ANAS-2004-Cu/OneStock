import { collection, doc, documentId, DocumentSnapshot, getDocs, limit, orderBy, query, QueryDocumentSnapshot, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Page, PAGE_SIZE, readPage } from './paging';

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

const toUser = (d: QueryDocumentSnapshot) => ({ ...d.data(), id: d.id }) as AdminUser;

/** A page of users, or those whose email, username or phone starts with the search text. */
export const listUsers = async (search: string, cursor: DocumentSnapshot | null = null): Promise<Page<AdminUser>> => {
  const users = collection(db, 'Users');
  const text = search.trim();
  if (!text) return readPage(query(users, orderBy(documentId())), cursor, toUser);
  const startsWith = (field: string, value: string) =>
    getDocs(query(users, where(field, '>=', value), where(field, '<=', `${value}\uf8ff`), limit(PAGE_SIZE)));
  const results = await Promise.all([startsWith('email', text.toLowerCase()), startsWith('username', text), startsWith('phone', text)]);
  const found = new Map(results.flatMap((r) => r.docs).map((d) => [d.id, toUser(d)]));
  return { items: [...found.values()], cursor: null };
};

export const setUserFlags = (id: string, flags: { isAdmin?: boolean; isBlocked?: boolean }) =>
  updateDoc(doc(db, 'Users', id), flags);
