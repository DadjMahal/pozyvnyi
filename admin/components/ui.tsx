'use client';
import type { Page } from '@/lib/api';

export function Pager<T>({ page, onPage }: { page: Page<T> | null; onPage: (p: number) => void }) {
  if (!page || page.last_page <= 1) return null;
  return (
    <div className="pager">
      <button className="btn" disabled={page.current_page <= 1} onClick={() => onPage(page.current_page - 1)}>←</button>
      <span className="mono">{page.current_page} / {page.last_page} · {page.total}</span>
      <button className="btn" disabled={page.current_page >= page.last_page} onClick={() => onPage(page.current_page + 1)}>→</button>
    </div>
  );
}

export function Tabs({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return <div className="tabs">{options.map(([v, n]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{n}</button>)}</div>;
}

const STATUS: Record<string, string> = { verified: 'ok', approved: 'ok', matched: 'ok', published: 'ok', active: 'ok', subscribed: 'ok', code: 'ok', amount_tag: 'ok', manual: 'ok',
  pending: 'warn', ambiguous: 'warn', flagged: 'warn', opened: 'warn', open: 'warn', amount_window: 'warn',
  rejected: 'bad', blocked: 'bad', error: 'bad', hidden: 'bad', upheld: 'bad' };
export const Status = ({ v }: { v?: string | null }) => <span className={`tag ${STATUS[v ?? ''] ?? ''}`}>{v ?? '—'}</span>;
