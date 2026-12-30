import { router } from 'expo-router';
import { hasOptions, lineKey } from '@shared/pricing';
import { t } from '@/i18n';
import { updateUserData } from '@/services/firebase/users';
import { hideToast, showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { maxAllowedFor, stockOf } from '@/utils/shop';

export interface CartEntry {
  productId: string;
  quantity: number;
  size?: string;
  color?: string;
}

export interface Choice {
  size?: string;
  color?: string;
}

export const cartEntriesOf = (cart: unknown): CartEntry[] =>
  (Array.isArray(cart) ? cart : [])
    .filter((entry) => entry && entry.productId)
    .map((entry) => ({
      productId: String(entry.productId),
      quantity: Number(entry.quantity) > 0 ? Number(entry.quantity) : 1,
      // Firestore refuses undefined, so an absent choice is left out.
      ...(entry.size ? { size: String(entry.size) } : {}),
      ...(entry.color ? { color: String(entry.color) } : {}),
    }));

/** The cart of the account, or of the visitor. */
export const useCart = () => useUserStore((state) => (state.user ? state.user.Cart : state.guestCart));

/** Number of lines, for the cart badge. */
export const useCartCount = () => cartEntriesOf(useCart()).length;

/** How many of a product are in the cart, over all its sizes and colours. */
export const quantityOf = (cart: unknown, productId: string) =>
  cartEntriesOf(cart).reduce((sum, e) => (e.productId === productId ? sum + e.quantity : sum), 0);

// What the database last accepted, to return to when a later write fails.
const confirmed: Record<string, unknown> = {};
const writing: Record<string, number> = {};

/**
 * Optimistic: the screen changes at once, the database is written behind it, and a failed
 * write puts the saved value back. The promise is for callers that must know the outcome.
 */
const saveField = async (field: 'Cart' | 'Fav', value: unknown, failure: string) => {
  const user = useUserStore.getState().user;
  if (!user?.uid) return false;
  const uid = String(user.uid);
  const key = `${uid}/${field}`;
  if (!writing[key]) confirmed[key] = user[field];
  writing[key] = (writing[key] ?? 0) + 1;
  useUserStore.getState().setUser({ ...user, [field]: value });
  const result = await updateUserData(uid, { [field]: value });
  writing[key] -= 1;
  if (result?.success) {
    confirmed[key] = value;
    return true;
  }
  const latest = useUserStore.getState().user;
  // A newer change is left alone: its own write decides.
  if (latest?.uid === uid && latest[field] === value) useUserStore.getState().setUser({ ...latest, [field]: confirmed[key] as never });
  showToast(failure, 'error');
  return false;
};

/** Changes the cart now; an account's copy is saved in the background. */
const saveCart = (cart: CartEntry[], failure = 'Failed to update cart') => {
  if (useUserStore.getState().user) saveField('Cart', cart, failure);
  else useUserStore.setState({ guestCart: cart });
  return true;
};

const currentCart = () => {
  const { user, guestCart } = useUserStore.getState();
  return cartEntriesOf(user ? user.Cart : guestCart);
};

/** Sets the quantity of a product (in one size and colour) in the cart; 0 removes it. */
export const setCartQuantity = async (product: any, quantity: number, choice: Choice = {}) => {
  const cart = currentCart();
  const line = cartEntriesOf([{ productId: product.id, quantity: Math.max(quantity, 1), ...choice }])[0];
  const key = lineKey(line);
  const current = cart.find((entry) => lineKey(entry) === key)?.quantity ?? 0;
  if (quantity > current) {
    if (stockOf(product.stockQuantity) <= 0) {
      showToast('This item is out of stock', 'error');
      return false;
    }
    const max = maxAllowedFor(product);
    if (quantityOf(cart, line.productId) - current + quantity > max) {
      showToast(t(Number(product.AvilableQuantityBerOeder) === max ? 'Max per order is {n}' : 'Only {n} in stock', { n: max }), 'error');
      return false;
    }
  }
  const next = quantity <= 0
    ? cart.filter((entry) => lineKey(entry) !== key)
    : current
      ? cart.map((entry) => (lineKey(entry) === key ? line : entry))
      : [...cart, line];
  return saveCart(next);
};

/** Adds one from a product list or page and offers the way to the cart. */
export const addToCart = async (product: any, choice: Choice = {}) => {
  // A product with sizes or colours is chosen on its page.
  if (hasOptions(product) && !choice.size && !choice.color) {
    router.push({ pathname: '/SinglePage', params: { productId: product.id } });
    return false;
  }
  const added = await setCartQuantity(product, 1, choice);
  if (added) showToast('Added to cart', 'success', { label: t('View cart'), onPress: () => { hideToast(); router.push('/Cart'); } });
  return added;
};

export const clearCart = () => saveCart([], 'Failed to clear cart');

/** Moves what a visitor collected into the account they signed in to. */
const mergeGuestCart = async () => {
  const { guestCart } = useUserStore.getState();
  if (!guestCart.length) return;
  useUserStore.setState({ guestCart: [] });
  const merged = new Map(currentCart().map((entry) => [lineKey(entry), entry]));
  for (const entry of cartEntriesOf(guestCart)) {
    const saved = merged.get(lineKey(entry));
    merged.set(lineKey(entry), saved ? { ...entry, quantity: Math.max(saved.quantity, entry.quantity) } : entry);
  }
  if (!(await saveField('Cart', [...merged.values()], 'Failed to update cart'))) useUserStore.setState({ guestCart });
};

useUserStore.subscribe((state, previous) => {
  if (state.user && !previous.user) mergeGuestCart();
});

export const toggleFavorite = async (productId: string) => {
  const user = useUserStore.getState().user;
  if (!user) {
    showToast('Please sign in to save favorites', 'error');
    return false;
  }
  const id = String(productId);
  const favorites = (user.Fav ?? []).map(String);
  const removing = favorites.includes(id);
  // Announced at once; a failed save replaces this with the error.
  showToast(removing ? 'Removed from wishlist' : 'Added to wishlist');
  saveField('Fav', removing ? favorites.filter((f) => f !== id) : [...favorites, id], 'Failed to update favorites');
  return true;
};
