import { addDoc, collection, deleteDoc, doc, DocumentSnapshot, endAt, getDoc, getDocs, limit, orderBy, query, QueryDocumentSnapshot, startAt, updateDoc, where } from 'firebase/firestore';
import { effectivePriceOf, searchFieldsFor } from '@/utils/shop';
import { db } from '../firebase/config';
import { Page, PAGE_SIZE, readPage } from './paging';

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
  /** Extra photos; `image` is the main one. */
  images?: string[];
  sizes?: string[];
  colors?: string[];
}

export type ProductInput = Omit<AdminProduct, 'id'>;

const toProduct = (d: QueryDocumentSnapshot): AdminProduct => {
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
  };
};

const products = () => collection(db, 'products');

/** A page of all products, or the matches of a search (whole word, else start of the name). */
export const listProducts = async (search: string, cursor: DocumentSnapshot | null = null): Promise<Page<AdminProduct>> => {
  const keyword = search.trim().toLowerCase();
  if (!keyword) return readPage(query(products(), orderBy('name')), cursor, toProduct);
  let { docs } = await getDocs(query(products(), where('search_tokens', 'array-contains', keyword), limit(PAGE_SIZE)));
  if (!docs.length) ({ docs } = await getDocs(query(products(), orderBy('name_search'), startAt(keyword), endAt(`${keyword}\uf8ff`), limit(PAGE_SIZE))));
  return { items: docs.map(toProduct), cursor: null };
};

export const getAdminProduct = async (id: string): Promise<AdminProduct | null> => {
  const snapshot = await getDoc(doc(db, 'products', id));
  return snapshot.exists() ? ({ ...snapshot.data(), id: snapshot.id } as AdminProduct) : null;
};

export const saveProduct = async (id: string | null, input: ProductInput, adminEmail: string) => {
  const record = { ...input, effectivePrice: effectivePriceOf(input.price, input.discount), ...searchFieldsFor(input.name, input.category) };
  if (id) await updateDoc(doc(db, 'products', id), { ...record, updatedAt: new Date() });
  else await addDoc(products(), { ...record, addedBy: adminEmail, createdAt: new Date() });
};

export const deleteProduct = (id: string) => deleteDoc(doc(db, 'products', id));
