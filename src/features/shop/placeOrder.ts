import { apiPost } from '@/services/server';
import { showToast } from '@/store/app';
import { useUserStore } from '@/store/user';

export interface OrderRequest {
  items: { productId: string; quantity: number; size?: string; color?: string }[];
  addressId: string;
  paymentMethod: 'CASH' | 'TRANSFER';
  /** What the customer saw; the server refuses the order if the real total differs. */
  expectedTotal: number;
  couponCode?: string;
  receiptUrl?: string;
  sender?: string;
}

/** The server checks prices and stock, creates the order and empties the cart. */
export const placeOrder = async (request: OrderRequest): Promise<boolean> => {
  try {
    await apiPost('/orders', request);
  } catch (error: any) {
    showToast(error?.message || 'Failed to place order', 'error');
    return false;
  }
  const user = useUserStore.getState().user;
  if (user) useUserStore.getState().setUser({ ...user, Cart: [] });
  showToast('Order placed successfully');
  return true;
};
