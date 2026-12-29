import { DocumentSnapshot, getDocs, limit, Query, query, QueryDocumentSnapshot, startAfter } from 'firebase/firestore';

export interface Page<T> { items: T[]; cursor: DocumentSnapshot | null }

export const PAGE_SIZE = 25;

/** Reads one page only, so a list costs as many reads as it shows. */
export const readPage = async <T>(base: Query, cursor: DocumentSnapshot | null, map: (d: QueryDocumentSnapshot) => T): Promise<Page<T>> => {
  const { docs } = await getDocs(query(base, ...(cursor ? [startAfter(cursor)] : []), limit(PAGE_SIZE)));
  return { items: docs.map(map), cursor: docs.length === PAGE_SIZE ? docs[docs.length - 1] : null };
};
