import { cache } from 'react';
import type { Soldier } from './types';

const BASE = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? '';

/** Серверний запит (SSR) без токена. status 0 = бекенд недоступний (напр. під час зборки) */
async function get<T>(path: string, revalidate: number): Promise<{ data: T | null; status: number }> {
  if (!/^https?:\/\//.test(BASE)) return { data: null, status: 0 };
  try {
    const r = await fetch(`${BASE}/api${path}`, { headers: { Accept: 'application/json' }, next: { revalidate: path.startsWith('/soldiers/') ? Math.min(revalidate, 5) : revalidate } });
    return { data: r.ok ? ((await r.json()) as T) : null, status: r.status };
  } catch {
    return { data: null, status: 0 };
  }
}

export const serverApi = async <T,>(path: string, revalidate = 30) => (await get<T>(path, revalidate)).data;

/** Профіль для SSR: один запит на рендер (метадані + сторінка + OG ділять результат) */
export const fetchSoldier = cache((slug: string) => get<Soldier>(`/soldiers/${encodeURIComponent(slug)}`, 30));
