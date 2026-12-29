# Deployment

On Windows use `npm.cmd` / `npx.cmd`.

## Order matters

1. Server, 2. database indexes and rules, 3. app / website. The new rules stop older app builds from ordering.

## 1. Server

```bash
cd server
npm install
npx wrangler login
npx wrangler deploy
```

First time only, give it its secrets (see [server/README.md](../server/README.md)).
Redeploy after any change in `server/` or `shared/`.

## 2. Database rules and indexes (from the repository root)

```bash
npx firebase-tools login
```

```bash
npx firebase-tools deploy --only firestore --project onestock-69dc0
```

This **replaces** the project's rules. Indexes take a few minutes to build.
Then, once: Admin > Dashboard > **Repair data**.

## 3. Website (EAS Hosting)

```bash
npx expo export -p web
```

```bash
npx eas-cli deploy --prod
```

## Android APK

```bash
npx eas-cli build -p android --profile preview
```

## First admin

Register in the app, then in the Firebase console set `isAdmin: true` (boolean) on `Users/{your uid}`.
