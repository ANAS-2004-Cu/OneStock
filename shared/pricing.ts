/** Price and stock rules. Used by the app (display) and by the server (the real calculation). */

export const effectivePriceOf = (price: unknown, discount: unknown): number => {
  const base = Number(price) || 0;
  const percent = Math.min(Math.max(Number(discount) || 0, 0), 100);
  return Math.max(0, Math.floor(base - (base * percent) / 100));
};

/** Products without a stock field are treated as available; an explicit 0 stays 0. */
export const stockOf = (value: unknown): number => {
  if (value === undefined || value === null || value === '') return 100;
  const stock = Number(value);
  return Number.isFinite(stock) ? Math.max(0, stock) : 100;
};

export const maxAllowedFor = (product: { stockQuantity?: unknown; AvilableQuantityBerOeder?: unknown } = {}): number => {
  const stock = stockOf(product.stockQuantity);
  const perOrder = Number(product.AvilableQuantityBerOeder);
  return perOrder > 0 ? Math.min(stock, perOrder) : stock;
};

/** Sizes and colours a product is sold in; empty when it has no choice to make. */
export const optionsOf = (product: { sizes?: unknown; colors?: unknown } = {}) => {
  const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String).map((v) => v.trim()).filter(Boolean) : []);
  return { sizes: list(product.sizes), colors: list(product.colors) };
};

export const hasOptions = (product: { sizes?: unknown; colors?: unknown } = {}) => {
  const { sizes, colors } = optionsOf(product);
  return sizes.length > 0 || colors.length > 0;
};

/** Identifies a cart line: the same product in another size or colour is a separate line. */
export const lineKey = (line: { productId: string; size?: string; color?: string }) =>
  [line.productId, line.size ?? '', line.color ?? ''].join('|');

/** The delivery fee of an order. Orders of at least `freeOver` ship free; 0 turns that off. */
export const shippingFor = (fee: unknown, subtotal: number, freeOver: unknown): number => {
  const limit = Number(freeOver) || 0;
  return limit > 0 && subtotal >= limit ? 0 : Number(fee) || 0;
};
