'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { money, opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';

export function PostComposer({ me, reload }: { me: Me; reload: () => Promise<void> }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function publish() {
    const bad = opsecCheck(body);
    if (bad) return toast(`🛡 OPSEC: схоже на ${bad} — приберіть це з тексту`);
    setBusy(true);
    const form = new FormData();
    form.append('body', body);
    if (file) form.append('media', file);
    try { await api('/me/posts', { method: 'POST', form }); setBody(''); setFile(null); await reload(); toast('Пост опубліковано'); }
    catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="grid2">
      <div className="card pad"><span className="mono">Новий пост на сайті</span>
        <textarea rows={5} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Що нового? (без геоданих і впізнаваних орієнтирів)" />
        <label className={`drop ${file ? 'ok' : ''}`}><input type="file" hidden accept="image/*,video/mp4" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><span>{file ? `✓ ${file.name}` : '⇪ Фото або відео (необов’язково)'}</span></label>
        <div className="note">Пост з&apos;явиться в «Стрічці» з позначкою «На сайті». Перед публікацією приберіть із фото геотеги та впізнавані орієнтири.</div>
        <button className="btn pri" disabled={busy || !body.trim()} onClick={publish}>Опублікувати</button>
      </div>
      <div className="card pad"><span className="mono">Останні пости</span>
        {me.posts.slice(0, 6).map((p) => (
          <div className="srow" key={p.id}>
            <span className="sm grow">{p.body.slice(0, 80)}{p.body.length > 80 ? '…' : ''}</span>
            <span className="mono">♥ {p.likes}</span>
            <button className="x" onClick={async () => { await api(`/me/posts/${p.id}`, { method: 'DELETE' }); await reload(); }}>✕</button>
          </div>
        ))}
        {!me.posts.length && <p className="mu">Ще немає</p>}
      </div>
    </div>
  );
}

export function ReportForm({ me, reload }: { me: Me; reload: () => Promise<void> }) {
  const toast = useToast();
  const reported = new Set(me.reports.map((r) => r.goalId));
  const goals = me.goals.filter((g) => !reported.has(g.id));
  const [goalId, setGoalId] = useState(goals[0]?.id ?? 0);
  const [spent, setSpent] = useState('');
  const [body, setBody] = useState('');
  const [receipts, setReceipts] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  async function publish() {
    setBusy(true);
    const form = new FormData();
    form.append('goal_id', String(goalId));
    form.append('spent', spent || '0');
    form.append('body', body);
    receipts.forEach((f) => form.append('receipts[]', f));
    photos.forEach((f) => form.append('photos[]', f));
    try {
      const r = await api<{ trustDelta: number }>('/me/reports', { method: 'POST', form });
      toast(`Звіт опубліковано · довіра ${r.trustDelta >= 0 ? '+' : ''}${r.trustDelta}`);
      setBody(''); setSpent(''); setReceipts([]); setPhotos([]);
      await reload();
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="grid2">
      <div className="card pad"><span className="mono">Новий звіт</span>
        {goals.length ? <>
          <label>Збір<select value={goalId} onChange={(e) => setGoalId(Number(e.target.value))}>{goals.map((g) => <option key={g.id} value={g.id}>{g.title} — {money(g.raised)}{g.closed ? ' (закрито)' : ''}</option>)}</select></label>
          <label>Фактично витрачено, ₴<input type="number" value={spent} onChange={(e) => setSpent(e.target.value)} /></label>
          <label>Що куплено і як використано<textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <label className={`drop ${receipts.length ? 'ok' : ''}`}><input type="file" hidden multiple accept="image/*,.pdf" onChange={(e) => setReceipts(Array.from(e.target.files ?? []))} /><span>{receipts.length ? `✓ чеків: ${receipts.length}` : '🧾 Чеки, накладні'}</span><span className="mono">щонайменше 1 чек — статус «підтверджено»</span></label>
          <label className={`drop ${photos.length ? 'ok' : ''}`}><input type="file" hidden multiple accept="image/*" onChange={(e) => setPhotos(Array.from(e.target.files ?? []))} /><span>{photos.length ? `✓ фото: ${photos.length}` : '📷 Фото покупки'}</span></label>
          <button className="btn pri" disabled={busy || !body.trim()} onClick={publish}>Опублікувати звіт</button>
        </> : <p className="mu">Немає зборів без звіту.</p>}
      </div>
      <div className="card pad"><span className="mono">Вплив на довіру</span>
        <div className="srow"><span>Звіт із чеками по закритому збору</span><span className="ok mono">↑ звітність</span></div>
        <div className="srow"><span>Звіт протягом 14 днів</span><span className="ok mono">↑ швидкість</span></div>
        <div className="srow"><span>Підтвердження донатерів</span><span className="ok mono">↑ спільнота</span></div>
        <div className="srow"><span>Збір без звіту понад 14 днів</span><span className="bad mono">−8</span></div>
      </div>
    </div>
  );
}
