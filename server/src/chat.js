import { HttpError } from './google.js';

const SYSTEM_PROMPT = `You are the customer support assistant of OneStock, an online store in Egypt.
Answer briefly, in the language of the customer (Egyptian Arabic or English).
Facts: delivery takes 1-3 working days in Cairo and Giza. Support is available daily 10am-8pm except Friday.
Returns are accepted within 14 days if the item is in its original condition.
Payment methods: cash on delivery, or InstaPay / mobile wallet transfer with a screenshot.
A customer can cancel an order from Profile > Orders while it is pending; other changes go through support (WhatsApp +201032672532).
Order status is shown in Profile > Orders. If you don't know something, say so and suggest contacting support.`;

/** Keeps the Gemini key on the server. */
export const chat = async (env, body) => {
  if (!env.GEMINI_API_KEY) throw new HttpError(503, 'The assistant is not configured yet. Please contact us on WhatsApp.');
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  if (!messages.length) throw new HttpError(400, 'Empty message');
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.content ?? '').slice(0, 1000) }] })),
    }),
  });
  if (!response.ok) throw new HttpError(502, 'Could not reach the assistant. Please try again.');
  const data = await response.json();
  return { reply: data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response' };
};
