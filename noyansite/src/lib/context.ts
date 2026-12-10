import { createContext, useContext, useState, type Dispatch, type SetStateAction } from 'react';
import type { AppState } from '../types';

export interface FeedView { mode: 'post' | 'acc'; category: string; sort: 'new' | 'top'; query: string; author: { id: string; nick: string } | null; }
export const initialFeed: FeedView = { mode: 'post', category: 'Tümü', sort: 'new', query: '', author: null };

interface AppContextValue {
  state: AppState;
  go: (path: string) => void;
  act: (name: string, payload: Record<string, unknown>) => Promise<void>;
  feed: FeedView;
  setFeed: Dispatch<SetStateAction<FeedView>>;
}
export const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext yok');
  return value;
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await task(); } catch (error) { alert((error as Error).message); } finally { setBusy(false); }
  };
  return { busy, run };
}
