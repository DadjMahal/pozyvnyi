'use client';
import { useState } from 'react';
import { dt, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager } from '@/components/ui';

type L = { id: number; action: string; subject_type?: string; subject_id?: number; meta?: Record<string, unknown>; ip?: string; created_at: string; actor?: { name: string } };

export default function Audit() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const { data } = useApi<Page<L>>(`/admin/audit?action=${encodeURIComponent(action)}&page=${page}`);
  return (
    <>
      <h1>Журнал дій</h1>
      <div className="row" style={{ marginBottom: 10 }}><input placeholder="Фільтр дії: verification, donation, soldier…" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} /></div>
      <table>
        <thead><tr><th>Коли</th><th>Хто</th><th>Дія</th><th>Об&apos;єкт</th><th>Деталі</th><th>IP</th></tr></thead>
        <tbody>{data?.data.map((l) => (
          <tr key={l.id}><td className="sm">{dt(l.created_at)}</td><td>{l.actor?.name ?? 'система'}</td><td className="mono">{l.action}</td><td className="sm">{l.subject_type} #{l.subject_id}</td><td className="sm"><code>{l.meta ? JSON.stringify(l.meta) : ''}</code></td><td className="sm">{l.ip}</td></tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
