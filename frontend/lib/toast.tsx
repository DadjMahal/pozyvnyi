'use client';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

const ToastCtx = createContext<(m: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState('');
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useCallback((m: string) => {
    setMsg(m); setOn(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), Math.min(6000, 2200 + m.length * 35)); // довший текст — довше на екрані
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div id="toast" className={on ? 'on' : ''} role="status" aria-live="polite" onClick={() => setOn(false)}>{msg}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Обгортка дії з відгуком: busy-ключ на час запиту, тост з помилкою, опційний тост успіху */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try { await fn(); if (ok) toast(ok); return true; }
    catch (e) { toast((e as Error).message || 'Щось пішло не так'); return false; }
    finally { setBusy(null); }
  }, [toast]);
  return { busy, run, toast };
}
