// Same-origin за замовчуванням: працює на будь-якому домені/IP без перебудови
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const TOKEN_KEY = 'pz_token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: unknown) { super(message); }
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); };

type Opts = Omit<RequestInit, 'body'> & { json?: unknown; form?: FormData };

/** Клієнтський запит до Laravel API з Bearer-токеном Sanctum */
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers as Record<string, string>) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  const res = await fetch(`${API_URL}/api${path}`, { ...opts, headers, body });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const first = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : null;
    throw new ApiError(res.status, first ?? data?.message ?? 'Помилка запиту', data);
  }
  return data as T;
}

/** Серверний запит (SSR) без токена */
export async function serverApi<T>(path: string, revalidate = 30): Promise<T | null> {
  const base = process.env.API_INTERNAL_URL ?? API_URL;
  if (!/^https?:\/\//.test(base)) return null; // під час зборки бекенда нема — фетчити кудись відносно не можна
  try {
    const r = await fetch(`${base}/api${path}`, { headers: { Accept: 'application/json' }, next: { revalidate } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
