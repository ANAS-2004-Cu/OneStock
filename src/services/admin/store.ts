import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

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
  const { docs } = await getDocs(collection(db, 'Manage'));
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
