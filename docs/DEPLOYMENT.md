# Deployment

On Windows use `npm.cmd` / `npx.cmd`.

## Automatic (after the one-time setup below)

| What changed | What happens on push to `main` |
|---|---|
| Anything | EAS Workflows (`.eas/workflows/deploy.yml`) publishes the website: https://onestock-store--anous.expo.app |
| `server/`, `shared/` | Cloudflare Workers Builds deploys the server |
| `firestore.rules`, indexes | Nothing: deploy by hand (section 2) |

**One-time setup**

1. From the repository root, sign in with the Expo account that owns the site name `onestock-store` and deploy once
   by hand: `npx eas-cli login`, `npx expo export -p web`, `npx eas-cli deploy --alias anous --prod`
2. On expo.dev open the project, then its GitHub settings, install the Expo GitHub app and select this repository.
3. On dash.cloudflare.com: Workers & Pages > `onestock-api` > Settings > Builds > connect this repository.
   Root directory `server`, deploy command `npx wrangler deploy`, branch `main`.

Android APKs are not built automatically; see "Android APK" below.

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
npx eas-cli deploy --alias anous --prod
```

## Android APK

```bash
npx eas-cli build -p android --profile preview
```

## First admin

Register in the app, then in the Firebase console set `isAdmin: true` (boolean) on `Users/{your uid}`.
