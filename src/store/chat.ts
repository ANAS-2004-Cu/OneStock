import { create } from 'zustand';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  products?: { id: string; name: string; price: number }[];
}

/** Kept while the app is open, so the conversation survives moving between screens. */
export const useChatStore = create<{ messages: ChatMessage[]; owner: string }>()(() => ({ messages: [], owner: '' }));
