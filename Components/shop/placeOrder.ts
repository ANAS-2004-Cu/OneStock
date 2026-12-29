import { createOrderFromCheckout, updateUserData } from '../../Backend/Firebase/DBAPI';
import { showToast } from '../../Backend/Zustand/AppStore';
import { useUserStore } from '../../Backend/Zustand/UserStore';

/** Creates the order and empties the cart. Returns true when the order exists. */
export const placeOrder = async (payload: any): Promise<boolean> => {
  try {
    const result = await createOrderFromCheckout(payload);
    if (!result?.success) {
      showToast(result?.error || 'Failed to create order', 'error');
      return false;
    }
    const user = useUserStore.getState().user;
    if (user) useUserStore.getState().setUser({ ...user, Cart: [] });
    const sync = await updateUserData(payload.userId, { Cart: [] });
    showToast(sync?.success ? 'Order placed successfully' : 'Order placed, but the cart did not sync', sync?.success ? 'success' : 'error');
    return true;
  } catch {
    showToast('Failed to place order', 'error');
    return false;
  }
};
