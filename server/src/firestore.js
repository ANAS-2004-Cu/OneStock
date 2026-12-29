import { accessToken, isEmulator } from './google.js';

const encode = (value) => {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  return { mapValue: { fields: encodeFields(value) } };
};
const encodeFields = (object) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

const decode = (value) => {
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode);
  if ('integerValue' in value) return Number(value.integerValue);
  if ('nullValue' in value) return null;
  return Object.values(value)[0];
};
const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decode(value)]));

const toDoc = (raw) => ({ id: raw.name.split('/').pop(), data: decodeFields(raw.fields) });

/** Minimal Firestore REST client with transactions. */
export const firestore = (env) => {
  const root = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
  const host = isEmulator(env) ? `http://${env.EMULATOR_HOST}:8080` : 'https://firestore.googleapis.com';
  const name = (path) => `${root}/${path}`;

  const call = async (suffix, body) => {
    const response = await fetch(`${host}/v1/${root}${suffix}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${await accessToken(env)}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data?.error?.message || data?.[0]?.error?.message || 'Database error');
      error.aborted = response.status === 409;
      throw error;
    }
    return data;
  };

  const getAll = async (paths, transaction) => {
    if (!paths.length) return [];
    const rows = await call(':batchGet', { documents: paths.map(name), transaction });
    const found = new Map(rows.filter((row) => row.found).map((row) => [row.found.name, decodeFields(row.found.fields)]));
    return paths.map((path) => found.get(name(path)) ?? null);
  };

  return {
    getAll,
    get: async (path, transaction) => (await getAll([path], transaction))[0],
    list: async (collection) => ((await call(`/${collection}?pageSize=300`)).documents || []).map(toDoc),
    where: async (collection, field, value, transaction) => {
      const rows = await call(':runQuery', {
        transaction,
        structuredQuery: {
          from: [{ collectionId: collection }],
          where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: encode(value) } },
        },
      });
      return rows.filter((row) => row.document).map((row) => toDoc(row.document));
    },
    newId: () => crypto.randomUUID().replace(/-/g, '').slice(0, 20),

    // Writes
    create: (path, data) => ({ update: { name: name(path), fields: encodeFields(data) }, currentDocument: { exists: false } }),
    update: (path, data) => ({ update: { name: name(path), fields: encodeFields(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true } }),
    remove: (path) => ({ delete: name(path) }),
    commit: async (writes) => {
      for (let i = 0; i < writes.length; i += 400) await call(':commit', { writes: writes.slice(i, i + 400) });
    },

    /** `work` reads with the given transaction id and returns the writes to apply atomically. */
    transaction: async (work) => {
      for (let attempt = 1; ; attempt += 1) {
        const { transaction } = await call(':beginTransaction', {});
        try {
          const { writes, result } = await work(transaction);
          await call(':commit', { writes, transaction });
          return result;
        } catch (error) {
          await call(':rollback', { transaction }).catch(() => {});
          if (!error.aborted || attempt >= 4) throw error;
        }
      }
    },
  };
};
