# OneStock

E-commerce app built with Expo (React Native) and Firebase. Shoppers and admins use the same app.

## Run

```bash
npm install
npx expo start
```

Optional `.env` values: `EXPO_PUBLIC_GOOGLE_API_KEY` (chat assistant), `EXPO_PUBLIC_GEMINI_MODEL`,
`EXPO_PUBLIC_IMGBB_API_KEY` (image uploads).

## Publish as a website (EAS Hosting)

The same code runs as a website on phones and computers. On Windows PowerShell use `npx.cmd` instead of `npx`.

```bash
npx expo export -p web
```

```bash
npx eas-cli deploy --prod
```

The first command builds into `dist/`; the second asks you to sign in to your Expo account and prints the site URL.

Every `EXPO_PUBLIC_*` value is written into the published files, so anyone can read it. Before making the site
public, do not build with a Gemini key that can bill you (restrict it, or leave it out and the chat will point
customers to WhatsApp).

## Firebase setup (once)

1. Review `firestore.rules`, then deploy it with the indexes. This **replaces** the current rules of the project.

   ```bash
   npx firebase-tools deploy --only firestore --project onestock-69dc0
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
