import type { Goal } from './types';

export const money = (kop: number, decimals = false) =>
  '₴' + (decimals
    ? (kop / 100).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(kop / 100).toLocaleString('uk-UA'));

export const k = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M'
  : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '') + 'K' : String(n);

export const ago = (iso?: string | null) => {
  if (!iso) return '';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? 'сьогодні' : d === 1 ? 'вчора' : d < 30 ? `${d} дн тому` : new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const time = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('uk-UA', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const pct = (g: Goal) => Math.min(100, Math.round((g.raised / Math.max(1, g.target)) * 100));
export const hm = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
export const day = (iso: string) => {
  const d = new Date(iso), n = new Date();
  const diff = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  return diff === 0 ? 'Сьогодні' : diff === 1 ? 'Вчора' : d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}) });
};
export const ini = (s: string) => s.slice(0, 2).toUpperCase();
/** Копіювання з відгуком: true, якщо вдалося */
export const copyText = (t: string) => (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => true, () => false);
export const tcol = (v: number) => (v >= 85 ? '#9dc35b' : v >= 60 ? '#d6c47c' : '#e3a13f');
export const tlabel = (v: number) => (v >= 85 ? 'Висока довіра' : v >= 60 ? 'Середня довіра' : 'Новий профіль');

const OPSEC: [RegExp, string][] = [
  [/\d{1,2}[.,]\d{3,}\s*[,;\s]\s*\d{1,3}[.,]\d{3,}/u, 'координати'],
  [/\b\d{2}[.,]\d{4,}\b/u, 'координату'],
  [/\b\d{1,2}[C-HJ-NP-X]\s?[A-HJ-NP-Z]{2}\s?\d{4,10}\b/u, 'MGRS-квадрат'],
  [/(координат|квадрат\s*\d|дислокац|позиці[яїю]\s+(в|у|біля|за))/iu, 'інформацію про позиції'],
];
export const opsecCheck = (t: string) => OPSEC.find(([re]) => re.test(t))?.[1] ?? null;
