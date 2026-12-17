'use client';
import { useState } from 'react';
import { dt, money, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type I = { id: number; code: string; status: string; label: string; expectedAmount: number; suggestedAmount: number; soldier?: { callsign: string }; donorName?: string; anonymous: boolean; createdAt: string; openedAt?: string; matchedAt?: string; amount?: number | null };

export default function Intents() {
  const [status, setStatus] = useState('');
  const [code, setCode] = useState('');
  const [page, setPage] = useState(1);
  const { data } = useApi<Page<I>>(`/admin/intents?status=${status}&code=${encodeURIComponent(code)}&page=${page}`);
  return (
    <>
      <h1>Наміри донатів</h1>
      <p className="mu sm" style={{ marginBottom: 10 }}>Створюються, коли користувач натискає «задонатити». created → opened (відкрив банку) → matched (monobank підтвердив) / expired.</p>
      <div className="row" style={{ marginBottom: 10 }}><input placeholder="Пошук за кодом PZ-…" value={code} onChange={(e) => { setCode(e.target.value); setPage(1); }} /></div>
      <Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[['', 'Усі'], ['created', 'Створені'], ['opened', 'Відкрили банку'], ['matched', 'Підтверджені'], ['expired', 'Прострочені']]} />
      <table>
        <thead><tr><th>Код</th><th>Військовий</th><th>На що</th><th>Сума</th><th>Донатер</th><th>Статус</th><th>Таймлайн</th></tr></thead>
        <tbody>{data?.data.map((i) => (
          <tr key={i.id}>
            <td><b>{i.code}</b></td><td>{i.soldier?.callsign}</td><td className="sm">{i.label}</td>
            <td>{money(i.suggestedAmount)}{i.amount != null && i.amount !== i.suggestedAmount && <div className="mu sm">надійшло {money(i.amount)}</div>}</td>
            <td className="sm">{i.anonymous ? 'Анонім' : i.donorName ?? '—'}</td>
            <td><Status v={i.status} /></td>
            <td className="sm">{dt(i.createdAt)}{i.openedAt && <div className="mu">відкрив {dt(i.openedAt)}</div>}{i.matchedAt && <div className="mu">оплата {dt(i.matchedAt)}</div>}</td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
