# Server (Cloudflare Worker)

Every request is `POST` with JSON. All but `/chat` need `Authorization: Bearer <Firebase ID token>`.

| Route | Does |
|---|---|
| `/orders` | Price the cart, apply the coupon, create the order, lower stock |
| `/orders/preview` | Same calculation without writing (coupon check) |
| `/orders/cancel` | Customer cancels a pending order |
| `/coupons/mine` | Coupons the customer can use |
| `/users/delete` | Admin deletes a customer, or a customer deletes themselves |
| `/chat` | Support assistant |

| File | Role |
|---|---|
| `src/index.js` | Routes, CORS, errors |
| `src/google.js` | Token check, service account, Firebase Auth |
| `src/firestore.js` | Small Firestore REST client with transactions |
| `src/orders.js`, `coupons.js`, `users.js`, `chat.js` | The features |
| `wrangler.toml` | Name and non-secret variables |

## Commands

```bash
npm install
npx wrangler dev
npx wrangler deploy
npx wrangler tail
```

`tail` shows live errors of the deployed server.

## Secrets (once)

PowerShell:

```bash
Get-Content C:\path\to\key.json -Raw | npx.cmd wrangler secret put SERVICE_ACCOUNT
```

```bash
npx.cmd wrangler secret put GEMINI_API_KEY
```

The service account key is downloaded from Firebase console > Project settings > Service accounts.
Never commit it; delete the file afterwards.
