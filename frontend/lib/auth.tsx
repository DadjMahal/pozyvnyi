'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api, getToken, setToken } from './api';
import type { User } from './types';

type Ctx = { user: User | null; ready: boolean; signIn: (token: string, user: User) => void; signOut: () => Promise<void>; refresh: () => Promise<void> };
const AuthCtx = createContext<Ctx | null>(null);
const USER_KEY = 'pz_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setU] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const path = usePathname();

  // користувача тримаємо ще й у localStorage: шапка і кабінет малюються миттєво, без очікування /auth/me
  const setUser = useCallback((u: User | null) => {
    setU(u);
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return; }
    try { setUser(await api<User>('/auth/me')); }
    catch (e) { if ((e as { status?: number }).status === 401) setUser(null); } // мережевий збій ≠ вихід
  }, [setUser]);

  useEffect(() => {
    if (getToken()) {
      try { const c = localStorage.getItem(USER_KEY); if (c) { setU(JSON.parse(c)); setReady(true); } } catch { /* зіпсований кеш */ }
    }
    refresh().finally(() => setReady(true));
    const out = () => setUser(null);
    window.addEventListener('pz:logout', out);
    return () => window.removeEventListener('pz:logout', out);
  }, [refresh, setUser]);

  // новачок після OAuth ще не обрав роль — ведемо на вибір (без повного перезавантаження)
  useEffect(() => {
    if (user?.needsRole && !path.startsWith('/onboard') && !path.startsWith('/oauth')) router.replace('/onboard');
  }, [user, path, router]);

  // стабільні ідентичності: інакше ефекти, що залежать від signIn, перезапускаються безкінечно
  const signIn = useCallback((token: string, u: User) => { setToken(token); setUser(u); setReady(true); }, [setUser]);
  const signOut = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } catch { /* токен і так викидаємо */ } setToken(null); setUser(null); }, [setUser]);

  const value = useMemo(() => ({ user, ready, signIn, signOut, refresh }), [user, ready, signIn, signOut, refresh]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('AuthProvider missing');
  return c;
};

/** Куди вести після входу: новачка — на вибір ролі, військового — в кабінет */
export const homeOf = (u: User) => (u.needsRole ? '/onboard' : u.role === 'soldier' ? '/cabinet' : '/');
