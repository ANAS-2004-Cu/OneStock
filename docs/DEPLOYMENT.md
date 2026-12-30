# Deployment

On Windows use `npm.cmd` / `npx.cmd`.

## Automatic (after the one-time setup below)

| What changed | What happens on push to `main` |
|---|---|
| `src/`, `shared/`, `assets/`, app config | EAS Workflows (`.eas/workflows/deploy.yml`) publishes the website, an over-the-air update, and a new APK in GitHub Releases |
| `server/`, `shared/` | Cloudflare Workers Builds deploys the server |
| `firestore.rules`, indexes | Nothing: deploy by hand (section 2) |

**One-time setup**

1. From the repository root, sign in and deploy the website once by hand (it asks you to pick the site address):
   `npx eas-cli login`, `npx expo export -p web`, `npx eas-cli deploy --prod`
2. Build Android once by hand, so EAS creates the signing key: `npx eas-cli build -p android --profile preview`
3. GitHub token for the releases: github.com > Settings > Developer settings > Fine-grained tokens. Only this
   repository, permission **Contents: Read and write**. Note its expiry date.
4. expo.dev > project > Environment variables: add `GITHUB_TOKEN`, environment `production`, visibility Secret.
5. On expo.dev open the project, then its GitHub settings, install the Expo GitHub app and select this repository.
6. On dash.cloudflare.com: Workers & Pages > `onestock-api` > Settings > Builds > connect this repository.
   Root directory `server`, deploy command `npx wrangler deploy`, branch `main`.

**Android**

- Newest APK, always at the same address: https://github.com/ANAS-2004-Cu/OneStock/releases/latest/download/OneStock.apk
- Installed apps also receive code changes by themselves (channel `preview`, same `version` in `app.json`).
  Bump `version` when you add a native library or change icon, name or permissions, so old apps do not get
  code they cannot run.
- Free EAS builds are limited per month and every app change on `main` uses one. When they run out, builds fail
  until next month (the website and updates keep working). Gather changes into fewer pushes to `main`.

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
