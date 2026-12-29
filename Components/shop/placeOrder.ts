import { apiPost } from '../../Backend/api';
import { showToast } from '../../Backend/Zustand/AppStore';
import { useUserStore } from '../../Backend/Zustand/UserStore';

export interface OrderRequest {
  items: { productId: string; quantity: number }[];
  addressId: string;
  paymentMethod: 'CASH' | 'TRANSFER';
  /** What the customer saw; the server refuses the order if the real total differs. */
  expectedTotal: number;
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
