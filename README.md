# OneStock

E-commerce app built with Expo (React Native) and Firebase. Shoppers and admins use the same app.

## Run

```bash
npm install
npx expo start
```

Optional `.env` values: `EXPO_PUBLIC_GOOGLE_API_KEY` (chat assistant), `EXPO_PUBLIC_GEMINI_MODEL`,
`EXPO_PUBLIC_IMGBB_API_KEY` (image uploads).

## Firebase setup (once)

1. Review `firestore.rules`, then deploy it with the indexes. This **replaces** the project's current rules, and older apps
   using the same project may stop working:

   ```bash
   npx firebase-tools deploy --only firestore --project cs-303-a525a
   ```

2. In the Firebase console set `isAdmin: true` on your own document in `Users`.
3. Sign in, then press **Dashboard → Repair data** once so older products and usernames get the new fields.

## Admin panel

Accounts with `isAdmin: true` open the admin panel after sign in: dashboard, products, orders, users, and store
settings (banners, featured products, categories, shipping fees).

## Local development without touching production data

Needs Java. Start the emulators, then point the app at them:

```bash
npx firebase-tools emulators:start --project demo-onestock
```

```bash
EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 npx expo start
```

## Product Filtering And Sorting Notes

The products query flow now supports global server-side sorting and pagination using a derived field:

- `effectivePrice` (price after discount)
- Cursor shape: `{ primaryValue, id }`
- Default pagination limit remains `20`

### Migration

Use **Repair data** in the admin dashboard.

### Indexes

Defined in `firestore.indexes.json`.
