'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { api, dt, money, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type D = { id: number; amount: number; occurredAt: string; comment?: string; from?: string; source: string; matchMethod: string; confidence: number;
  intent?: { code: string; label: string; donorName?: string } | null; soldier?: { id: number; callsign: string }; jar?: { title: string } | null; goal?: { title: string } | null; meta?: { candidates?: string[] } | null };
type Cand = { code: string; suggestedAmount: number; expectedAmount: number; label: string; status: string; createdAt: string };

function Donations() {
  const params = useSearchParams();
  const [match, setMatch] = useState(params.get('match') ?? '');
  const [page, setPage] = useState(1);
  const { data, reload } = useApi<Page<D>>(`/admin/donations?match=${match}&page=${page}`);
  const [open, setOpen] = useState<D | null>(null);
  const [cands, setCands] = useState<Cand[]>([]);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  async function openMatch(d: D) {
    setOpen(d); setCode(d.meta?.candidates?.[0] ?? ''); setCands(await api<Cand[]>(`/admin/donations/${d.id}/candidates`).catch(() => []));
  }
  async function doMatch() {
    if (!open) return;
    try { await api(`/admin/donations/${open.id}/match`, { method: 'POST', json: { code } }); setMsg('Зіставлено'); setOpen(null); reload(); } catch (e) { setMsg((e as Error).message); }
  }
  async function unmatch(d: D) {
    if (!confirm('Скасувати зіставлення?')) return;
    await api(`/admin/donations/${d.id}/unmatch`, { method: 'POST' }); reload();
  }

  return (
    <>
      <h1>Донати (надходження в банки)</h1>
      <p className="mu sm" style={{ marginBottom: 10 }}>Гроші ми не приймаємо — тут факти надходжень у банки військових, отримані з вебхуків monobank, і їх зіставлення з намірами на сайті.</p>
      <Tabs value={match} onChange={(m) => { setMatch(m); setPage(1); }} options={[['', 'Усі'], ['matched', 'Зіставлені'], ['ambiguous', 'Неоднозначні'], ['unmatched', 'Без наміру']]} />
      {msg && <div className="card sm">{msg}</div>}
      <table>
        <thead><tr><th>Коли</th><th>Військовий</th><th>Сума</th><th>Метод</th><th>Намір</th><th>Коментар / від</th><th /></tr></thead>
        <tbody>{data?.data.map((d) => (
          <tr key={d.id}>
            <td className="sm">{dt(d.occurredAt)}<div className="mono">{d.source}</div></td>
            <td>{d.soldier?.callsign}<div className="mono">{d.jar?.title}</div></td>
            <td><b>{money(d.amount)}</b></td>
            <td><Status v={d.matchMethod} /><div className="mono">{d.confidence}%</div></td>
            <td className="sm">{d.intent ? <><b>{d.intent.code}</b><br />{d.intent.label}</> : d.meta?.candidates?.length ? <span className="mu">кандидати: {d.meta.candidates.join(', ')}</span> : '—'}</td>
            <td className="sm">{d.comment}<div className="mu">{d.from}</div></td>
            <td>{d.intent ? <button className="btn" onClick={() => unmatch(d)}>Розв&apos;язати</button> : <button className="btn pri" onClick={() => openMatch(d)}>Зіставити</button>}</td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
      {open && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="mono">Ручне зіставлення · {money(open.amount)} · {dt(open.occurredAt)}</div>
          <table style={{ margin: '10px 0' }}><tbody>{cands.map((c) => (
            <tr key={c.code} onClick={() => setCode(c.code)} style={{ cursor: 'pointer', outline: code === c.code ? '1px solid var(--ac)' : undefined }}>
              <td><b>{c.code}</b></td><td>{money(c.suggestedAmount)} <span className="mu">(база {money(c.expectedAmount)})</span></td><td>{c.label}</td><td><Status v={c.status} /></td><td className="sm">{dt(c.createdAt)}</td>
            </tr>
          ))}</tbody></table>
          {!cands.length && <p className="mu sm">Кандидатів у вікні ±3 год немає — можна ввести код вручну.</p>}
          <div className="row"><input placeholder="PZ-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn pri" onClick={doMatch}>Зіставити</button><button className="btn" onClick={() => setOpen(null)}>Скасувати</button></div>
        </div>
      )}
    </>
  );
}

export default function DonationsPage() {
  return <Suspense fallback={null}><Donations /></Suspense>;
}
