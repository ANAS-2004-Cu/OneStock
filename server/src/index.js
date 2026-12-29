import { chat } from './chat.js';
import { firestore } from './firestore.js';
import { HttpError, verifyIdToken } from './google.js';
import { cancelOrder, createOrder } from './orders.js';
import { deleteUser } from './users.js';

// Callers prove who they are with a token, not a cookie, so any origin may call.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (data, status = 200) => Response.json(data, { status, headers: cors });

const routes = {
  '/orders': async (request, env, body) => createOrder(firestore(env), (await verifyIdToken(request, env)).sub, body),
  '/orders/cancel': async (request, env, body) => cancelOrder(firestore(env), (await verifyIdToken(request, env)).sub, body),
  '/users/delete': async (request, env, body) => deleteUser(env, firestore(env), await verifyIdToken(request, env), body),
  '/chat': async (request, env, body) => chat(env, body),
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const route = routes[new URL(request.url).pathname];
    if (!route || request.method !== 'POST') return json({ error: 'Not found' }, 404);
    try {
      const text = await request.text();
      if (text.length > 20_000) throw new HttpError(413, 'Request too large');
      let body;
      try {
        body = JSON.parse(text || '{}') ?? {};
      } catch {
        throw new HttpError(400, 'Invalid request');
      }
      return json(await route(request, env, body));
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      console.error(error);
      return json({ error: 'Something went wrong, please try again' }, 500);
    }
  },
};
