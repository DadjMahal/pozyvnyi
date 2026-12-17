'use client';
import { useState } from 'react';
import { api, dt, openFile, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type V = {
  id: number; documentType: string; diiaConfirmed: boolean; hasDocument: boolean; hasSelfie: boolean; status: string; reviewNote?: string;
  createdAt: string; referrer?: { slug: string; callsign: string; trust_score: number } | null; filesPurged: boolean;
  soldier: { id: number; slug: string; callsign: string; fullName?: string; roleTitle?: string; front?: string; user?: { name: string; email?: string; phone?: string } };
};
const DOC: Record<string, string> = { military_id: 'Військовий квиток', ubd: 'Посвідчення УБД', unit_letter: 'Довідка з частини' };

export default function Verifications() {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const { data, reload, error } = useApi<Page<V>>(`/admin/verifications?status=${status}&page=${page}`);
  const [msg, setMsg] = useState('');

  async function act(v: V, kind: 'approve' | 'reject') {
    const note = kind === 'reject' ? prompt('Причина відмови (побачить військовий):') : '';
    if (kind === 'reject' && !note) return;
    try { await api(`/admin/verifications/${v.id}/${kind}`, { method: 'POST', json: { note } }); setMsg(`${v.soldier.callsign}: ${kind === 'approve' ? 'схвалено' : 'відхилено'}`); reload(); }
    catch (e) { setMsg((e as Error).message); }
  }
  const view = (v: V, kind: string) => openFile(`/admin/verifications/${v.id}/file/${kind}`).catch((e) => setMsg(e.message));

  return (
    <>
      <h1>Верифікації</h1>
      <Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[['pending', 'Очікують'], ['approved', 'Схвалені'], ['rejected', 'Відхилені']]} />
      {msg && <div className="card sm" style={{ marginBottom: 10 }}>{msg}</div>}
      {error && <div className="err">{error}</div>}
      {data?.data.map((v) => (
        <div className="card vcard" key={v.id}>
          <div>
            <div className="row"><b>{v.soldier.callsign}</b><Status v={v.status} /><span className="mono">{dt(v.createdAt)}</span></div>
            <div className="sm" style={{ marginTop: 6 }}>ПІБ: <b>{v.soldier.fullName ?? '—'}</b> · {v.soldier.roleTitle ?? '—'} · {v.soldier.front ?? '—'}</div>
            <div className="sm mu">Акаунт: {v.soldier.user?.name} · {v.soldier.user?.email ?? v.soldier.user?.phone}</div>
            {v.documentType && <div className="sm">Документ: {DOC[v.documentType] ?? v.documentType}</div>}
            {v.diiaConfirmed && <div className="sm">Дія.Підпис: ✓</div>}
            {v.referrer && <div className="sm">Поручитель: <b>{v.referrer.callsign}</b> (довіра {v.referrer.trust_score})</div>}
            {v.reviewNote && <div className="sm mu">Примітка: {v.reviewNote}</div>}
            <div className="row" style={{ marginTop: 8 }}>
              {v.filesPurged ? <span className="mu sm">Файли видалено після перевірки</span> : <>
                <button className="btn" disabled={!v.hasDocument} onClick={() => view(v, 'document')}>📄 Документ</button>
                <button className="btn" disabled={!v.hasSelfie} onClick={() => view(v, 'selfie')}>🤳 Селфі</button>
              </>}
            </div>
          </div>
          {v.status === 'pending' && <div className="row" style={{ alignItems: 'flex-start' }}>
            <button className="btn ok" onClick={() => act(v, 'approve')}>Схвалити</button>
            <button className="btn bad" onClick={() => act(v, 'reject')}>Відхилити</button>
          </div>}
        </div>
      ))}
      {data && !data.data.length && <p className="mu">Порожньо</p>}
      <Pager page={data} onPage={setPage} />
    </>
  );
}
