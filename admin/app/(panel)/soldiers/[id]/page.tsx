'use client';
import { use, useState } from 'react';
import { api, dt, money, SITE_URL } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Status } from '@/components/ui';

type Detail = {
  profile: { slug: string; callsign: string; status: string; roleTitle?: string; front?: string; bio?: string; trust: { score: number; parts: Record<string, number> }; goals: { id: number; title: string; raised: number; target: number; closed: boolean }[]; reports: { id: number; title: string; status: string }[] };
  fullName?: string; user?: { email?: string; phone?: string; is_blocked: boolean };
  verifications: { id: number; status: string; createdAt: string; reviewNote?: string }[];
  monobank?: { driver: string; webhookStatus: string; lastEventAt?: string; lastError?: string; jars: { id: number; title: string; url: string; balance: number }[] } | null;
  donations: { id: number; amount: number; occurredAt: string; matchMethod: string; intent?: { code: string; label: string } | null }[];
  complaints: { id: number; reason: string; status: string; body?: string }[];
};

export default function SoldierDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: d, reload } = useApi<Detail>(`/admin/soldiers/${id}`);
  const [msg, setMsg] = useState('');
  if (!d) return null;
  const p = d.profile;

  async function setStatus(status: string) {
    const note = prompt(`Змінити статус на «${status}». Коментар:`) ?? undefined;
    try { await api(`/admin/soldiers/${id}`, { method: 'PATCH', json: { status, note } }); setMsg('Статус змінено'); reload(); } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <>
      <div className="row"><h1 className="grow">{p.callsign} <Status v={p.status} /></h1>
        <a className="btn" href={`${SITE_URL}/${p.slug}`} target="_blank" rel="noreferrer">Сторінка ↗</a>
        <button className="btn" onClick={async () => { await api(`/admin/soldiers/${id}/recalc-trust`, { method: 'POST' }); reload(); }}>Перерахувати довіру</button>
        {p.status !== 'verified' && <button className="btn ok" onClick={() => setStatus('verified')}>Верифікувати</button>}
        {p.status !== 'blocked' ? <button className="btn bad" onClick={() => setStatus('blocked')}>Заблокувати</button> : <button className="btn" onClick={() => setStatus('verified')}>Розблокувати</button>}
      </div>
      {msg && <div className="card sm">{msg}</div>}
      <div className="grid2">
        <div className="card">
          <div className="mono">Профіль</div>
          <p className="sm">ПІБ: <b>{d.fullName ?? '—'}</b><br />{p.roleTitle} · {p.front}<br />{d.user?.email ?? d.user?.phone}</p>
          <p className="sm mu">{p.bio}</p>
          <div className="mono" style={{ marginTop: 10 }}>Довіра: {p.trust.score}</div>
          <div className="sm">{Object.entries(p.trust.parts).map(([k, v]) => `${k}: ${v}`).join(' · ')}</div>
        </div>
        <div className="card">
          <div className="mono">monobank</div>
          {d.monobank ? <>
            <p className="sm">Режим: <b>{d.monobank.driver}</b> · вебхук <Status v={d.monobank.webhookStatus} /> · остання подія {dt(d.monobank.lastEventAt)}</p>
            {d.monobank.lastError && <p className="err sm">{d.monobank.lastError}</p>}
            {d.monobank.jars.map((j) => <div className="sm" key={j.id}>🏦 {j.title} · {money(j.balance)} · <a href={j.url} target="_blank" rel="noreferrer">{j.url}</a></div>)}
          </> : <p className="mu sm">Не підключено</p>}
        </div>
      </div>
      <h2>Збори</h2>
      <table><tbody>{p.goals.map((g) => <tr key={g.id}><td>{g.title}</td><td>{money(g.raised)} / {money(g.target)}</td><td>{g.closed ? <span className="tag ok">закрито</span> : <span className="tag">відкритий</span>}</td><td>{p.reports.find((r) => r.title === g.title) ? 'звіт ✓' : g.closed ? <span className="tag warn">без звіту</span> : ''}</td></tr>)}</tbody></table>
      <h2>Останні донати</h2>
      <table><tbody>{d.donations.map((x) => <tr key={x.id}><td className="sm">{dt(x.occurredAt)}</td><td><b>{money(x.amount)}</b></td><td><Status v={x.matchMethod} /></td><td className="sm">{x.intent ? `${x.intent.code} · ${x.intent.label}` : '—'}</td></tr>)}</tbody></table>
      <h2>Верифікації</h2>
      <table><tbody>{d.verifications.map((v) => <tr key={v.id}><td>{dt(v.createdAt)}</td><td><Status v={v.status} /></td><td className="sm">{v.reviewNote}</td></tr>)}</tbody></table>
      <h2>Скарги</h2>
      {d.complaints.length ? <table><tbody>{d.complaints.map((c) => <tr key={c.id}><td>{c.reason}</td><td><Status v={c.status} /></td><td className="sm">{c.body}</td></tr>)}</tbody></table> : <p className="mu sm">Немає</p>}
    </>
  );
}
