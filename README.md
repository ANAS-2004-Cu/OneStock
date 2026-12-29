# OneStock

E-commerce app built with Expo (React Native) and Firebase. Shoppers and admins use the same app.

## Run

```bash
npm install
npx expo start
```

`.env` values: `EXPO_PUBLIC_API_URL` (the server below; required for ordering, cancelling, deleting users
and the chat) and optionally `EXPO_PUBLIC_IMGBB_API_KEY` (image uploads).

## Server (Cloudflare Workers, free plan)

`server/` creates orders (it reads prices, stock and shipping fees itself), cancels them, deletes accounts and
holds the Gemini key. On Windows PowerShell use `npm.cmd` / `npx.cmd`. Do the steps in this order.

1. Firebase console > Project settings > Service accounts > Generate new private key. Save it outside the repo.
2. Deploy the server:

   ```bash
   cd server
   npm install
   npx wrangler login
   npx wrangler deploy
   ```

3. Give it the key (PowerShell; change the path), then delete the file:

   ```bash
   Get-Content C:\path\to\key.json -Raw | npx.cmd wrangler secret put SERVICE_ACCOUNT
   ```

4. Optional, for the chat assistant: `npx wrangler secret put GEMINI_API_KEY`
5. Put the URL that `deploy` printed in the app's `.env`: `EXPO_PUBLIC_API_URL=https://onestock-api.<name>.workers.dev`
6. Deploy the new Firestore rules (below). They stop the app from creating orders or changing stock directly,
   so older builds of the app can no longer order.
7. In the app: Admin > Store > Payments, add your InstaPay / wallet number to offer transfer payment.

Test locally: create `server/.dev.vars` with `FIREBASE_PROJECT_ID=demo-onestock` and `EMULATOR_HOST=127.0.0.1`,
run `npx wrangler dev`, and use `EXPO_PUBLIC_API_URL=http://127.0.0.1:8787`.

## Publish as a website (EAS Hosting)

The same code runs as a website on phones and computers. On Windows PowerShell use `npx.cmd` instead of `npx`.

```bash
npx expo export -p web
```

```bash
npx eas-cli deploy --prod
```

The first command builds into `dist/`; the second asks you to sign in to your Expo account and prints the site URL.

Every `EXPO_PUBLIC_*` value is written into the published files, so anyone can read it. Keep secrets on the server.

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
