/**
 * Creates a GitHub release and attaches the APK. Run by .eas/workflows/release-android.yml.
 * The file is always named OneStock.apk, so this address is always the newest app:
 * https://github.com/<repository>/releases/latest/download/OneStock.apk
 */
import { readFile } from 'node:fs/promises';

// Plain Node script, not app code: Metro does not inline these.
// eslint-disable-next-line expo/no-env-var-destructuring
const { GITHUB_TOKEN, REPOSITORY, APK_PATH, VERSION, BUILD_ID, COMMIT } = process.env;
const api = process.env.GITHUB_API_URL || 'https://api.github.com';

for (const name of ['GITHUB_TOKEN', 'REPOSITORY', 'APK_PATH', 'BUILD_ID']) {
  if (!process.env[name]) throw new Error(`Missing ${name}. See docs/DEPLOYMENT.md.`);
}

const call = async (url, options) => {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', ...options.headers },
  });
  if (!response.ok) throw new Error(`GitHub ${response.status}: ${await response.text()}`);
  return response.json();
};

// A run started from a computer may be built from a commit that was never pushed.
// GitHub refuses a release on a commit it does not have, so it then goes on the default branch.
const pushed = COMMIT && (await fetch(`${api}/repos/${REPOSITORY}/commits/${COMMIT}`, {
  headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
})).ok;
if (!pushed) console.warn(`Commit ${COMMIT || '(unknown)'} is not on GitHub; releasing on the default branch.`);

const tag = `v${VERSION || '1.0.0'}-${BUILD_ID.slice(0, 8)}`;
const release = await call(`${api}/repos/${REPOSITORY}/releases`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tag_name: tag,
    target_commitish: pushed ? COMMIT : undefined,
    name: `OneStock ${tag}`,
    body: 'Android app. Download OneStock.apk and open it on the phone.',
    // Published only after the file is attached, so "latest" never points at an empty release.
    draft: true,
  }),
});

await call(`${release.upload_url.split('{')[0]}?name=OneStock.apk`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/vnd.android.package-archive' },
  body: await readFile(APK_PATH),
});

const published = await call(`${api}/repos/${REPOSITORY}/releases/${release.id}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ draft: false, make_latest: 'true' }),
});
console.log('Released', published.html_url);
