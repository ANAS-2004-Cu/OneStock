# Architecture

```
 App (Expo: Android / iOS / web)
   │  reads catalogue, own profile, own orders, reviews ──────────►  Firestore  (guarded by firestore.rules)
   │  sign in / sign up / reset password ─────────────────────────►  Firebase Auth
   │  uploads images ─────────────────────────────────────────────►  ImgBB
   │  order, cancel, coupon, delete account, chat ────────────────►  Cloudflare Worker (server/)
                                                                        │ service account: Firestore + Auth
                                                                        └ API key: Gemini
```

## The one rule

**The app is not trusted with anything that is money.** It sends product ids, quantities, the address id, the
payment method and a coupon code. The server reads prices, stock, shipping fee and coupon from the database.
`firestore.rules` stops the app from creating orders, changing stock or reading coupons.

Admins write directly to Firestore; the rules check `isAdmin` on their user document.

## Data model (Firestore)

| Collection | Holds | Who writes |
|---|---|---|
| `Users/{uid}` | profile, `Cart` (product, quantity, size, color), `Fav`, `Addresses`, `isAdmin`, `isBlocked` | owner (not the two flags), admin |
| `usernames/{name}` | which uid took a username | owner, admin |
| `products/{id}` | name, price, discount, `effectivePrice`, `stockQuantity` (shared by all sizes and colors), `image`, `images`, `sizes`, `colors`, search fields | admin, server (stock) |
| `Orders/{id}` | items, address copy, totals, `discount`, `couponCode`, `status`, `paymentStatus` | server creates, admin updates |
| `coupons/{CODE}` | rules and `usedCount` | admin, server |
| `couponUses/{CODE}__{uid}` | how often a customer used a code | server, admin |
| `reviews/{id}` | rating and comment | author |
| `Manage/*` | two documents: home content (banners, featured) and settings (categories, cities, fees, `FreeShippingOver`, payment accounts) | admin |

Order status: `pending → confirmed → shipped → delivered`, or `cancelled` (returns stock and the coupon use).

## Keeping Firestore reads low (free plan: 50,000 a day)

- Shop lists load 20 products at a time; admin lists 25, with "Load more".
- Dashboard totals use count/sum queries instead of downloading documents.
- The chat keeps the catalogue in memory for 10 minutes (up to 300 products).
- "Repair data" in the admin panel reads everything: run it once, not routinely.
