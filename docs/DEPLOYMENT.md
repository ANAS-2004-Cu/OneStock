# Deployment

On Windows use `npm.cmd` / `npx.cmd`.

## Websites (automatic on every push to `main`)

| Site | Host | Configured in |
|---|---|---|
| **Main:** https://onestock-store--anous.expo.app | EAS Hosting | `.eas/workflows/deploy.yml` |
| Alternative: https://one-stock.vercel.app | Vercel (also makes a preview for other branches) | `vercel.json` |

The server (`server/`, `shared/`) deploys by itself only if Cloudflare Workers Builds is connected (step 3).
`firestore.rules` and indexes are always deployed by hand (section 2).

**One-time setup**

1. From the repository root, sign in with the Expo account that owns the site name `onestock-store` and deploy once
   by hand: `npx eas-cli login`, `npx expo export -p web`, `npx eas-cli deploy --alias anous --prod`
2. On expo.dev open the project, then its GitHub settings, install the Expo GitHub app and select this repository.
3. On dash.cloudflare.com: Workers & Pages > `onestock-api` > Settings > Builds > connect this repository.
   Root directory `server`, deploy command `npx wrangler deploy`, branch `main`.

## Android release (only when you run it)

```bash
npx eas-cli workflow:run .eas/workflows/release-android.yml
```

It builds the APK and publishes it in GitHub Releases. The newest one is always at
https://github.com/ANAS-2004-Cu/OneStock/releases/latest/download/OneStock.apk (after the first run).
Bump `version` in `app.json` after adding a native library or changing icon, name or permissions.
Free EAS builds are limited per month.

**One-time setup**

1. Build once by hand so EAS creates the signing key: `npx eas-cli build -p android --profile preview`
2. github.com > Settings > Developer settings > Fine-grained tokens: only this repository, permission
   **Contents: Read and write**. Note its expiry date.
3. expo.dev > project > Environment variables: add `GITHUB_TOKEN`, environment `production`, visibility Secret.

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

## First admin

Register in the app, then in the Firebase console set `isAdmin: true` (boolean) on `Users/{your uid}`.
