import { collection, DocumentData, getDocs } from 'firebase/firestore';
import { db } from './config';

interface ManageDocResponse {
  success: boolean;
  home: DocumentData | null;
  settings: DocumentData | null;
  error?: string;
}

/** The Manage collection: one document holds home page content, the other store settings. */
export const fetchManageDocs = async (): Promise<ManageDocResponse> => {
  try {
    const docs = (await getDocs(collection(db, 'Manage'))).docs.map((d) => d.data());
    const home = docs.find((d) => d.Ad || d.TopSelling || d.NewArrival) ?? docs[0] ?? null;
    const settings = docs.find((d) => d.AvilableCategory || d.RegionFee || d.AvilableRegion) ?? docs[1] ?? null;
    return { success: true, home, settings };
  } catch (error: any) {
    return { success: false, home: null, settings: null, error: error?.message || 'Failed to load the store' };
  }
};
