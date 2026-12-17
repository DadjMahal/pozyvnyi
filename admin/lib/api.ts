// Same-origin: адмінка живе під /odminka-rozminka того ж домену
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? '';
const KEY = 'pz_admin_token';

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(KEY));
export const setToken = (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export async function api<T = any>(path: string, opts: Omit<RequestInit, 'body'> & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const t = getToken();
  if (t) headers.Authorization = `Bearer ${t}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  const res = await fetch(`${API_URL}/api${path}`, { ...opts, headers, body });
  if (res.status === 401) { setToken(null); if (typeof window !== 'undefined') window.location.href = '/odminka-rozminka/login'; }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `Помилка ${res.status}`);
  return data as T;
}

/** Відкрити захищений файл (документ верифікації) у новій вкладці */
export async function openFile(path: string) {
  const res = await fetch(`${API_URL}/api${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('Файл недоступний');
  const url = URL.createObjectURL(await res.blob());
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export type Page<T> = { data: T[]; current_page: number; last_page: number; total: number };
export const money = (kop: number) => '₴' + (kop / 100).toLocaleString('uk-UA', { maximumFractionDigits: 2 });
export const dt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
