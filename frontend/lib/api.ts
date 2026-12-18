// Same-origin за замовчуванням: працює на будь-якому домені/IP без перебудови
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
export const apiUrl = (path: string) => `${API_URL}/api${path}`;
const TOKEN_KEY = 'pz_token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: unknown) { super(message); }
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); };
const authHeader = (): Record<string, string> => { const t = getToken(); return t ? { Authorization: `Bearer ${t}` } : {}; };

type Opts = Omit<RequestInit, 'body'> & { json?: unknown; form?: FormData };

/** Клієнтський запит до Laravel API з Bearer-токеном Sanctum */
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...authHeader(), ...(opts.headers as Record<string, string>) };
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  let res: Response;
  try { res = await fetch(apiUrl(path), { ...opts, headers, body }); }
  catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiError(0, 'Немає звʼязку із сервером. Перевірте інтернет і спробуйте ще раз'); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    // протухлий токен: виходимо один раз, а не сиплемо помилками на кожній дії
    if (res.status === 401 && headers.Authorization && getToken()) { setToken(null); window.dispatchEvent(new Event('pz:logout')); }
    const first = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : null;
    throw new ApiError(res.status, first ?? data?.message ?? 'Помилка запиту', data);
  }
  return data as T;
}

const visible = () => new Promise<void>((ok) => {
  if (document.visibilityState === 'visible') return ok();
  const h = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', h); ok(); } };
  document.addEventListener('visibilitychange', h);
});

/**
 * SSE через fetch (EventSource не вміє Authorization). Сам перепідключається з backoff,
 * у фоновій вкладці не тримає зʼєднання. path — функція, щоб кожне підключення брало свіжий ?after=.
 */
export async function sse(path: () => string, on: (event: string, data: any) => void, signal: AbortSignal, onLive?: (live: boolean) => void) {
  let fails = 0;
  while (!signal.aborted) {
    await visible();
    try {
      const res = await fetch(apiUrl(path()), { headers: { Accept: 'text/event-stream', ...authHeader() }, signal, cache: 'no-store' });
      if ([401, 403, 404].includes(res.status)) return;
      if (!res.ok || !res.body) throw new Error('stream');
      onLive?.(true); fails = 0;
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      read: for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop() ?? '';
        for (const part of parts) {
          const ev = /^event: (.+)$/m.exec(part)?.[1];
          const data = /^data: (.+)$/m.exec(part)?.[1];
          if (!ev || !data) continue;
          if (ev === 'reconnect') { reader.cancel().catch(() => {}); break read; }
          try { on(ev, JSON.parse(data)); } catch { /* биту подію пропускаємо */ }
        }
      }
    } catch {
      if (signal.aborted) return;
      fails++; onLive?.(false);
    }
    await new Promise((r) => setTimeout(r, fails ? Math.min(15000, 1000 * 2 ** fails) : 200));
  }
}
