// Same-origin за замовчуванням: працює на будь-якому домені/IP без перебудови
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const TOKEN_KEY = 'pz_token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: unknown) { super(message); }
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); };
export const authHeader = (): Record<string, string> => { const t = getToken(); return t ? { Authorization: `Bearer ${t}` } : {}; };

type Opts = Omit<RequestInit, 'body'> & { json?: unknown; form?: FormData };

/** Клієнтський запит до Laravel API з Bearer-токеном Sanctum */
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const { json, form, ...init } = opts;
  const headers: Record<string, string> = { Accept: 'application/json', ...authHeader(), ...(init.headers as Record<string, string>) };
  let body: BodyInit | undefined;
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError(0, 'Немає зʼєднання. Перевірте інтернет і спробуйте ще раз');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const first = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : null;
    const fallback = res.status === 429 ? 'Забагато запитів — зачекайте трохи' : res.status >= 500 ? 'Сервер тимчасово недоступний' : 'Помилка запиту';
    throw new ApiError(res.status, first ?? data?.message ?? fallback, data);
  }
  return data as T;
}

/** Серверний запит (SSR) без токена. revalidate — ISR-кеш Next (секунди). */
export async function serverApi<T>(path: string, revalidate = 30): Promise<T | null> {
  const base = process.env.API_INTERNAL_URL ?? API_URL;
  if (!/^https?:\/\//.test(base)) return null; // під час зборки бекенда нема
  try {
    const r = await fetch(`${base}/api${path}`, { headers: { Accept: 'application/json' }, next: { revalidate } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
