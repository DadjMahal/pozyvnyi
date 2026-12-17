'use client';
import { useState } from 'react';
import { api, dt, money, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status } from '@/components/ui';

type C = { id: number; driver: string; webhookStatus: string; lastEventAt?: string; lastError?: string; soldier?: { callsign: string; slug: string }; jars: { id: number; title: string; balance: number; tracked: boolean }[]; updatedAt: string };

export default function Monobank() {
  const [page, setPage] = useState(1);
  const { data, reload } = useApi<Page<C>>(`/admin/monobank?page=${page}`);
  const [msg, setMsg] = useState('');
  return (
    <>
      <h1>Підключення monobank</h1>
      <p className="mu sm" style={{ marginBottom: 10 }}>personal — особистий токен + вебхук (автопідтвердження). public — лише посилання на банку. Якщо подій немає понад 14 днів — підключення варто перевірити.</p>
      {msg && <div className="card sm">{msg}</div>}
      <table>
        <thead><tr><th>Військовий</th><th>Режим</th><th>Вебхук</th><th>Остання подія</th><th>Банки</th><th>Помилка</th><th /></tr></thead>
        <tbody>{data?.data.map((c) => (
          <tr key={c.id}>
            <td>{c.soldier?.callsign}<div className="mono">/{c.soldier?.slug}</div></td>
            <td>{c.driver}</td>
            <td><Status v={c.webhookStatus} /></td>
            <td className="sm">{dt(c.lastEventAt)}</td>
            <td className="sm">{c.jars.map((j) => <div key={j.id}>{j.title} · {money(j.balance)} {j.tracked ? '✓' : ''}</div>)}</td>
            <td className="sm" style={{ color: 'var(--bad)' }}>{c.lastError}</td>
            <td>{c.driver === 'personal' && <button className="btn" onClick={async () => { try { await api(`/admin/monobank/${c.id}/resubscribe`, { method: 'POST' }); setMsg('Підписку оновлено'); reload(); } catch (e) { setMsg((e as Error).message); } }}>Оновити підписку</button>}</td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
