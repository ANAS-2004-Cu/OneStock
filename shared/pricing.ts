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
