import { API_URL } from '@/config';
import { auth } from '@/services/firebase/config';

/** Calls the OneStock server as the signed-in user. Errors carry a message fit for showing. */
export const apiPost = async <T,>(path: string, body: unknown): Promise<T> => {
  const token = await auth.currentUser?.getIdToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection to the store server');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || 'Something went wrong, please try again');
  return data as T;
};
