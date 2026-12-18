'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from './api';
import type { User } from './types';

type Ctx = { user: User | null; ready: boolean; signIn: (token: string, user: User) => void; signOut: () => Promise<void>; refresh: () => Promise<void> };
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return; }
    try {
      const u = await api<User>('/auth/me');
      setUser(u);
      // новачок після OAuth ще не обрав роль — ведемо на вибір
      if (u.needsRole && typeof window !== 'undefined' && !/^\/(onboard|oauth)/.test(window.location.pathname)) {
        window.location.assign('/onboard');
      }
    } catch { setToken(null); setUser(null); }
  }, []);

  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);

  // стабільні ідентичності: інакше ефекти, що залежать від signIn, перезапускаються безкінечно
  const signIn = useCallback((token: string, u: User) => { setToken(token); setUser(u); }, []);
  const signOut = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } catch {} setToken(null); setUser(null); }, []);

  return <AuthCtx.Provider value={{ user, ready, signIn, signOut, refresh }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('AuthProvider missing');
  return c;
};
