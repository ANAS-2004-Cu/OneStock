import { collection, doc, documentId, DocumentData, DocumentSnapshot, endAt, getDoc, getDocs, limit, orderBy, query, QueryConstraint, startAfter, startAt, where } from 'firebase/firestore';
import { stockOf } from '@/utils/shop';
import { db } from './config';

export interface ProductSummary {
  id: string;
  name: string;
  description: string;
  price: number;
  discount: number;
  image: string;
  category: string;
  stockQuantity: number;
  AvilableQuantityBerOeder: number;
}

export type ProductOrderField = 'name' | 'effectivePrice';
export type ProductOrderDirection = 'asc' | 'desc';
export interface ProductsPageCursor { primaryValue: string | number; id: string }
export type SearchProductsPageCursor = DocumentSnapshot<DocumentData> | null;

const products = () => collection(db, 'products');

const toProduct = (snapshot: DocumentSnapshot<DocumentData>): ProductSummary => {
  const data = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    name: data.name || '',
    description: data.description || '',
    price: Number(data.price) || 0,
    discount: Number(data.discount) || 0,
    image: typeof data.image === 'string' ? data.image : '',
    category: data.category || '',
    stockQuantity: stockOf(data.stockQuantity),
    AvilableQuantityBerOeder: Number(data.AvilableQuantityBerOeder) || 0,
  };
};

export const getProductById = async (productId: string): Promise<DocumentData | null> => {
  if (!productId) return null;
  const snapshot = await getDoc(doc(db, 'products', productId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

/** Fetches specific products (cart, wishlist, curated lists). Firestore allows 10 ids per query. */
export const getProductsByIds = async (ids: string[]): Promise<ProductSummary[]> => {
  const results: ProductSummary[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const snapshot = await getDocs(query(products(), where(documentId(), 'in', ids.slice(i, i + 10).map(String))));
    results.push(...snapshot.docs.map(toProduct));
  }
  return results;
};

/** One page of the catalogue, optionally narrowed by category and price. */
export const getProductsPage = async (options: {
  limit?: number;
  cursor?: ProductsPageCursor | null;
  category?: string | null;
  priceMin?: number | null;
  priceMax?: number | null;
  orderBy?: ProductOrderField;
  orderDirection?: ProductOrderDirection;
}) => {
  const pageSize = options.limit || 20;
  const hasMin = typeof options.priceMin === 'number';
  const hasMax = typeof options.priceMax === 'number';
  const field = options.orderBy || (hasMin || hasMax ? 'effectivePrice' : 'name');
  const direction = options.orderDirection || 'asc';

  const constraints: QueryConstraint[] = [];
  if (options.category) constraints.push(where('category', '==', options.category));
  if (hasMin) constraints.push(where('effectivePrice', '>=', options.priceMin));
  if (hasMax) constraints.push(where('effectivePrice', '<=', options.priceMax));
  constraints.push(orderBy(field, direction), orderBy(documentId(), direction));
  if (options.cursor) constraints.push(startAfter(options.cursor.primaryValue, options.cursor.id));
  constraints.push(limit(pageSize));

  const { docs } = await getDocs(query(products(), ...constraints));
  const last = docs[docs.length - 1];
  return {
    items: docs.map(toProduct),
    cursor: last ? { primaryValue: last.data()[field] ?? '', id: last.id } : null,
    hasMore: docs.length === pageSize,
  };
};

/** Whole-word match first; if nothing matches, names that start with the text. */
export const getSearchProductsPage = async (options: { searchText: string; limit?: number; cursor?: SearchProductsPageCursor }) => {
  const pageSize = options.limit || 20;
  const keyword = options.searchText.trim().toLowerCase();
  if (!keyword) return { items: [] as ProductSummary[], cursor: null, hasMore: false };

  const after = options.cursor ? [startAfter(options.cursor)] : [];
  let { docs } = await getDocs(query(products(), where('search_tokens', 'array-contains', keyword), ...after, limit(pageSize)));
  if (!docs.length) {
    const prefix = [orderBy('name_search'), startAt(keyword), endAt(`${keyword}\uf8ff`)];
    ({ docs } = await getDocs(query(products(), ...prefix, ...after, limit(pageSize))));
  }
  return { items: docs.map(toProduct), cursor: docs[docs.length - 1] ?? null, hasMore: docs.length === pageSize };
};

export const getProductNameSuggestions = async (options: { searchText: string; limit?: number }) => {
  const { items } = await getSearchProductsPage({ searchText: options.searchText, limit: options.limit ?? 8 });
  return { items: items.map(({ name }) => ({ name })) };
};
