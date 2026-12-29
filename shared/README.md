# Shared rules

Imported by the app (`@shared/...`) and by the server, so both calculate the same way. Keep these files free of
React, Firebase or Cloudflare imports.

- `pricing.ts`: discounted price, stock, per-order limit
- `coupons.ts`: coupon types, eligibility and discount

After editing: redeploy the server **and** rebuild the app.
