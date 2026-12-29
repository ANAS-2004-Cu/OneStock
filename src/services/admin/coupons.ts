import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { Coupon } from '@shared/coupons';
import { db } from '../firebase/config';

export const listCoupons = async (): Promise<Coupon[]> => {
  const { docs } = await getDocs(collection(db, 'coupons'));
  return docs.map((d) => ({ ...(d.data() as Coupon), code: d.id })).sort((a, b) => a.code.localeCompare(b.code));
};

/** Creates or edits; the number of uses is kept. */
export const saveCoupon = async (coupon: Omit<Coupon, 'usedCount'>, isNew: boolean) => {
  const ref = doc(db, 'coupons', coupon.code);
  if (isNew && (await getDoc(ref)).exists()) throw new Error('A coupon with this code already exists');
  if (isNew) await setDoc(ref, { ...coupon, usedCount: 0, createdAt: new Date() });
  else await updateDoc(ref, { ...coupon });
};

export const setCouponActive = (code: string, active: boolean) => updateDoc(doc(db, 'coupons', code), { active });
export const deleteCoupon = (code: string) => deleteDoc(doc(db, 'coupons', code));
