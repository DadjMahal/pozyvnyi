'use client';
import { useState } from 'react';
import { api, dt, money, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type R = { id: number; title: string; body: string; raised: number; spent: number; status: string; confirmations: number; publishedAt: string; soldier?: { callsign: string }; files: { id: number; kind: string; url: string }[] };

export default function Reports() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, reload } = useApi<Page<R>>(`/admin/reports?status=${status}&page=${page}`);
  const set = async (r: R, s: string) => { await api(`/admin/reports/${r.id}`, { method: 'PATCH', json: { status: s } }); reload(); };
  return (
    <>
      <h1>Звіти</h1>
      <Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[['', 'Усі'], ['published', 'Опубліковані'], ['flagged', 'Позначені'], ['hidden', 'Приховані']]} />
      {data?.data.map((r) => (
        <div className="card" key={r.id} style={{ marginBottom: 10 }}>
          <div className="row"><b className="grow">{r.soldier?.callsign} · {r.title}</b><Status v={r.status} /><span className="mono">{dt(r.publishedAt)}</span></div>
          <div className="sm" style={{ margin: '6px 0' }}>Зібрано {money(r.raised)} · витрачено {money(r.spent)} · підтверджень {r.confirmations}{r.spent < r.raised * 0.8 && <span className="tag warn" style={{ marginLeft: 6 }}>витрачено &lt; 80%</span>}</div>
          <p className="sm mu" style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
          <div className="row" style={{ margin: '8px 0' }}>{r.files.map((f) => <a key={f.id} className="btn" href={f.url} target="_blank" rel="noreferrer">{f.kind === 'receipt' ? '🧾' : '📷'} файл</a>)}{!r.files.length && <span className="tag warn">без файлів</span>}</div>
          <div className="row">
            <button className="btn ok" onClick={() => set(r, 'published')}>Опублікувати</button>
            <button className="btn" onClick={() => set(r, 'flagged')}>Позначити</button>
            <button className="btn bad" onClick={() => set(r, 'hidden')}>Приховати</button>
          </div>
        </div>
      ))}
      <Pager page={data} onPage={setPage} />
    </>
  );
}
