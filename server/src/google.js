import { createRemoteJWKSet, decodeJwt, importPKCS8, jwtVerify, SignJWT } from 'jose';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Local emulators accept unsigned tokens, so this is only ever allowed for a "demo-" project.
export const isEmulator = (env) => Boolean(env.EMULATOR_HOST) && env.FIREBASE_PROJECT_ID.startsWith('demo-');

const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

/** Returns the claims of a valid Firebase ID token. */
export const verifyIdToken = async (request, env) => {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Please sign in');
  try {
    const project = env.FIREBASE_PROJECT_ID;
    const claims = isEmulator(env)
      ? decodeJwt(token)
      : (await jwtVerify(token, jwks, { issuer: `https://securetoken.google.com/${project}`, audience: project, algorithms: ['RS256'] })).payload;
    if (!claims.sub) throw new Error('no subject');
    return claims;
  } catch {
    throw new HttpError(401, 'Your session expired, please sign in again');
  }
};

let cached = null;

/** OAuth token of the service account, used for Firestore and Auth admin calls. */
export const accessToken = async (env) => {
  if (isEmulator(env)) return 'owner';
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const account = JSON.parse(env.SERVICE_ACCOUNT);
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(account.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  const data = await response.json();
  if (!data.access_token) throw new Error(`Service account rejected: ${data.error_description || data.error}`);
  cached = { token: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return cached.token;
};

const identity = async (env, method, body) => {
  const host = isEmulator(env) ? `http://${env.EMULATOR_HOST}:9099/identitytoolkit.googleapis.com` : 'https://identitytoolkit.googleapis.com';
  const response = await fetch(`${host}/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:${method}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { ok: response.ok, data: await response.json().catch(() => ({})) };
};

/** When the account was registered, from Firebase Auth (the profile's date can be edited by its owner). */
export const accountCreatedAt = async (env, uid) => {
  const { ok, data } = await identity(env, 'lookup', { localId: [uid] });
  if (!ok) throw new Error(`Could not read the account: ${data?.error?.message}`);
  return Number(data.users?.[0]?.createdAt) || Date.now();
};

export const deleteAuthUser = async (env, uid) => {
  const { ok, data } = await identity(env, 'delete', { localId: uid });
  // Already gone: a repeated request must still be able to clean up the data.
  if (!ok && data?.error?.message !== 'USER_NOT_FOUND') throw new Error(`Could not delete the account: ${data?.error?.message}`);
};
