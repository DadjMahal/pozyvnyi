'use client';
import Link from 'next/link';
import { useState } from 'react';
import { dt, money, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type Row = { id: number; slug: string; callsign: string; status: string; trust: number; tracking: string; webhook?: string; donations: number; sum: number; createdAt: string; user?: { email?: string; phone?: string } };

export default function Soldiers() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data } = useApi<Page<Row>>(`/admin/soldiers?q=${encodeURIComponent(q)}&status=${status}&page=${page}`);
  return (
    <>
      <h1>Військові</h1>
      <div className="row" style={{ marginBottom: 10 }}><input placeholder="Позивний або слаг" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      <Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[['', 'Усі'], ['pending', 'На перевірці'], ['verified', 'Верифіковані'], ['draft', 'Чернетки'], ['rejected', 'Відхилені'], ['blocked', 'Заблоковані']]} />
      <table>
        <thead><tr><th>Позивний</th><th>Статус</th><th>Довіра</th><th>monobank</th><th>Донати</th><th>Контакт</th><th>Створено</th></tr></thead>
        <tbody>{data?.data.map((s) => (
          <tr key={s.id}>
            <td><Link href={`/soldiers/${s.id}`}><b>{s.callsign}</b></Link><div className="mono">/{s.slug}</div></td>
            <td><Status v={s.status} /></td>
            <td><b>{s.trust}</b></td>
            <td>{s.tracking}{s.webhook && <div><Status v={s.webhook} /></div>}</td>
            <td>{s.donations} · {money(s.sum)}</td>
            <td className="sm">{s.user?.email ?? s.user?.phone}</td>
            <td className="sm">{dt(s.createdAt)}</td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
