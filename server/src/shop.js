// The same price and stock rules as Backend/utils/shop.ts in the app.
export const effectivePriceOf = (price, discount) => {
  const base = Number(price) || 0;
  const percent = Math.min(Math.max(Number(discount) || 0, 0), 100);
  return Math.max(0, Math.floor(base - (base * percent) / 100));
};

export const stockOf = (value) => {
  if (value === undefined || value === null || value === '') return 100;
  const stock = Number(value);
  return Number.isFinite(stock) ? Math.max(0, stock) : 100;
};

export const maxAllowedFor = (product) => {
  const stock = stockOf(product.stockQuantity);
  const perOrder = Number(product.AvilableQuantityBerOeder);
  return perOrder > 0 ? Math.min(stock, perOrder) : stock;
};
