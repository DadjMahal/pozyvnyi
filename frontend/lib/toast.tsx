'use client';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

export type ToastKind = 'ok' | 'err' | 'info';
type ToastFn = (m: string, kind?: ToastKind) => void;
const ToastCtx = createContext<ToastFn>(() => {});

/** Тост з типом: ok — зелений ✓, err — червоний, info — нейтральний. Помилки тримаються довше. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; kind: ToastKind; n: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useCallback<ToastFn>((m, kind) => {
    const k: ToastKind = kind ?? (/^(не вдалося|помилка|немає|невірн|забагато|сервер)/i.test(m) ? 'err' : 'ok');
    setT((p) => ({ m, kind: k, n: (p?.n ?? 0) + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), k === 'err' ? 4500 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div id="toast" key={t?.n} className={t ? `on ${t.kind}` : ''} role={t?.kind === 'err' ? 'alert' : 'status'} aria-live="polite" onClick={() => setT(null)}>
        {t && <><i className="ti">{t.kind === 'err' ? '!' : t.kind === 'ok' ? '✓' : 'i'}</i>{t.m}</>}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
