import { updateUserData } from '../../Backend/Firebase/DBAPI';
import { showToast } from '../../Backend/Zustand/AppStore';
import { useUserStore } from '../../Backend/Zustand/UserStore';
import { maxAllowedFor, stockOf } from '../../Backend/utils/shop';

export interface CartEntry {
  productId: string;
  quantity: number;
}

export const cartEntriesOf = (cart: unknown): CartEntry[] =>
  (Array.isArray(cart) ? cart : [])
    .filter((entry) => entry && entry.productId)
    .map((entry) => ({ productId: String(entry.productId), quantity: Number(entry.quantity) > 0 ? Number(entry.quantity) : 1 }));

/** Writes a user field optimistically and rolls it back when saving fails. */
const saveField = async (field: 'Cart' | 'Fav', value: unknown, failure: string) => {
  const user = useUserStore.getState().user;
  if (!user?.uid) return false;
  useUserStore.getState().setUser({ ...user, [field]: value });
  const result = await updateUserData(String(user.uid), { [field]: value });
  if (!result?.success) {
    useUserStore.getState().setUser(user);
    showToast(failure, 'error');
  }
  return Boolean(result?.success);
};

/** Sets the quantity of a product in the cart; 0 removes it. */
export const setCartQuantity = async (product: any, quantity: number) => {
  const user = useUserStore.getState().user;
  if (!user) {
    showToast('Please sign in to use the cart', 'error');
    return false;
  }
  const id = String(product.id);
  const cart = cartEntriesOf(user.Cart);
  const current = cart.find((entry) => entry.productId === id)?.quantity ?? 0;
  if (quantity > current) {
    if (stockOf(product.stockQuantity) <= 0) {
      showToast('This item is out of stock', 'error');
      return false;
    }
    const max = maxAllowedFor(product);
    if (quantity > max) {
      showToast(Number(product.AvilableQuantityBerOeder) === max ? `Max per order is ${max}` : `Only ${max} in stock`, 'error');
      return false;
    }
  }
  const next = quantity <= 0
    ? cart.filter((entry) => entry.productId !== id)
    : current
      ? cart.map((entry) => (entry.productId === id ? { productId: id, quantity } : entry))
      : [...cart, { productId: id, quantity }];
  return saveField('Cart', next, 'Failed to update cart');
};

export const clearCart = () => saveField('Cart', [], 'Failed to clear cart');

export const toggleFavorite = async (productId: string) => {
  const user = useUserStore.getState().user;
  if (!user) {
    showToast('Please sign in to save favorites', 'error');
    return false;
  }
  const id = String(productId);
  const favorites = (user.Fav ?? []).map(String);
  const removing = favorites.includes(id);
  const ok = await saveField('Fav', removing ? favorites.filter((f) => f !== id) : [...favorites, id], 'Failed to update favorites');
  if (ok) showToast(removing ? 'Removed from wishlist' : 'Added to wishlist');
  return ok;
};
