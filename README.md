# OneStock

Online store for Android, iOS and the web from one codebase. Shoppers and admins use the same app.

**Stack:** Expo (React Native, expo-router) · Firebase Auth and Firestore · Cloudflare Workers · Gemini · ImgBB.
Everything runs on free plans.

## Features

- Catalogue with search, filters, reviews and wishlist; photo gallery, sizes and colors, sharing on WhatsApp
- Cart for visitors and customers, checkout, optional free shipping over an amount
- Cash on delivery, or InstaPay / mobile wallet transfer confirmed by an admin
- Coupons: percent, fixed or free shipping, with audiences, dates, limits and categories
- Support chat that knows the catalogue, delivery fees and the customer's orders
- Admin panel: dashboard, products, orders, coupons, users, store content
- Arabic (right to left) and English, dark mode, phone and desktop layouts

## Live

| | Address | Host | Updated |
|---|---|---|---|
| **Main website** | https://onestock-store--anous.expo.app | EAS Hosting | every push to `main` |
| Alternative website | https://one-stock.vercel.app | Vercel | every push to `main` |
| Android app | [Releases](https://github.com/ANAS-2004-Cu/OneStock/releases) | GitHub | when the release workflow is run |

## Quick start

```bash
npm install
npx expo start
```

On Windows PowerShell use `npm.cmd` / `npx.cmd`.

## Repository layout

| Path | What is inside |
|---|---|
| [`src/`](src/README.md) | The app: screens, components, services, state |
| [`server/`](server/README.md) | Cloudflare Worker: orders, coupons, account deletion, chat |
| [`shared/`](shared/README.md) | Business rules used by both app and server |
| [`scripts/`](scripts/README.md) | One-off maintenance scripts |
| [`docs/`](docs/) | Guides |
| `assets/` | Images |
| `.eas/workflows/` | Website deploy (automatic) and APK release (manual) |
| `firestore.rules`, `firestore.indexes.json` | Database security and indexes |

## Documentation

- [Developer guide (Arabic)](docs/DEVELOPER-GUIDE.md): external services, keys, and how to change each one
- [Architecture](docs/ARCHITECTURE.md): how the parts talk to each other, and the data model
- [Deployment](docs/DEPLOYMENT.md): server, database rules, website, Android
- [Coupons](docs/COUPONS.md): every option and how it is checked

## Checks

```bash
npx tsc --noEmit
```

```bash
npx eslint .
```
