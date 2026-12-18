'use client';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { api } from '@/lib/api';
import { money, opsecCheck } from '@/lib/format';
import { useAction } from '@/lib/toast';
import type { Soldier } from '@/lib/types';
import Modal from '../Modal';

const MEDIA = 'image/*,video/*';
const pickFiles = (e: ChangeEvent<HTMLInputElement>, max: number) => { const f = [...(e.target.files ?? [])].slice(0, max); e.target.value = ''; return f; };
type Props = { s: Soldier; short?: boolean; onClose: () => void; onDone: () => void };

/** Пост або твіт. Твіт — одна думка до 280 символів, без медіа. На телефоні — кнопка «Камера». */
export function PostComposer({ s, short = false, onClose, onDone }: Props) {
  const { busy, run } = useAction();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  // object URL створюємо раз на набір файлів і звільняємо — інакше вони плодяться на кожен рендер
  const previews = useMemo(() => files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith('video') })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);
  const max = short ? 280 : 3000;
  const left = max - body.length;
  const bad = opsecCheck(body);
  const big = files.find((f) => f.size > 50 * 1024 * 1024);
  const add = (list: File[]) => setFiles((f) => [...f, ...list].slice(0, 6));
  const canPost = !busy && !bad && !big && left >= 0 && (body.trim().length >= 3 || (!short && files.length > 0));

  const publish = () => run('post', async () => {
    const fd = new FormData();
    fd.append('body', body.trim());
    if (!short) files.forEach((f) => fd.append('media[]', f));
    await api('/me/posts', { method: 'POST', form: fd });
    onDone(); onClose();
  }, short ? 'Твіт опубліковано ✓' : 'Пост опубліковано ✓');

  return (
    <Modal title={short ? `Твіт · ${s.callsign}` : `Новий пост · ${s.callsign}`} onClose={busy ? () => {} : onClose}>
      <label>{short ? 'Коротко, одна думка' : 'Що відбувається?'}
        <textarea rows={short ? 3 : 6} maxLength={max} value={body} autoFocus onChange={(e) => setBody(e.target.value)}
          placeholder={short ? 'Без географії та номерів частин.' : 'Пост з фронту — без географії і номерів частин…'} />
      </label>
      <div className={`counter ${left < 20 ? 'warnt' : ''}`}>{left} символів лишилось</div>
      {bad && <div className="err">🛡 OPSEC: текст схожий на {bad}. Приберіть це перед публікацією.</div>}
      {!short && (
        <div className="mediabtns">
          <label className="drop mini">
            <input type="file" hidden accept={MEDIA} capture="environment" onChange={(e) => add(pickFiles(e, 6))} />
            <span>📸 Камера</span><span className="mono">фото або відео</span>
          </label>
          <label className="drop mini">
            <input type="file" hidden multiple accept={MEDIA} onChange={(e) => add(pickFiles(e, 6))} />
            <span>🖼 Галерея</span><span className="mono">до 6 файлів</span>
          </label>
        </div>
      )}
      {previews.length > 0 && (
        <div className="thumbs">
          {previews.map((p, i) => (
            <span key={p.url} className="pvthumb">
              {p.video ? <video src={p.url} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}
              <button className="x" aria-label="Прибрати файл" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
            </span>
          ))}
        </div>
      )}
      {big && <div className="err">Файл «{big.name}» більший за 50 МБ — оберіть менший.</div>}
      <button className={`btn pri wide ${busy ? 'busy' : ''}`} disabled={!canPost} onClick={publish}>
        {busy ? (files.length ? 'Завантажуємо медіа…' : 'Публікуємо…') : short ? 'Твітнути' : 'Опублікувати'}
      </button>
      <p className="mu xs">Гео і метадані з фото/відео стираються автоматично (безпека).</p>
    </Modal>
  );
}

/** Звіт по збору: закриває збір і піднімає довіру. Один звіт на збір. */
export function ReportComposer({ s, onClose, onDone }: Props) {
  const { busy, run } = useAction();
  const goals = useMemo(() => s.goals.filter((g) => !s.reports.some((r) => r.goalId === g.id)), [s.goals, s.reports]);
  const [f, setF] = useState({ goal_id: String(goals[0]?.id ?? ''), title: '', body: '', spent: '' });
  const [receipts, setReceipts] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const up = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const publish = () => run('report', async () => {
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => v && fd.append(k, v));
    receipts.forEach((x) => fd.append('receipts[]', x));
    photos.forEach((x) => fd.append('photos[]', x));
    await api('/me/reports', { method: 'POST', form: fd });
    onDone(); onClose();
  }, 'Звіт опубліковано — довіра зросла ✓');

  return (
    <Modal title={`Звіт · ${s.callsign}`} onClose={busy ? () => {} : onClose}>
      {!goals.length ? <p className="mu">Немає зборів без звіту. Створіть збір у кабінеті — і відзвітуйте, коли закриєте.</p> : (
        <>
          <p className="mu sm">Звіт закриває збір і піднімає рейтинг довіри. Із чеками — статус «підтверджено».</p>
          <label>Збір
            <select value={f.goal_id} onChange={(e) => up({ goal_id: e.target.value })}>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.title} — {money(g.raised)}{g.closed ? ' (закрито)' : ''}</option>)}
            </select>
          </label>
          <label>Заголовок (необовʼязково)<input value={f.title} maxLength={120} placeholder="Звіт по збору" onChange={(e) => up({ title: e.target.value })} /></label>
          <label>Що куплено — деталі
            <textarea rows={5} maxLength={5000} value={f.body} onChange={(e) => up({ body: e.target.value })} placeholder="Що, де, за скільки… (мін. 10 символів)" />
          </label>
          <label>Витрачено, ₴<input type="number" inputMode="decimal" min={0} value={f.spent} onChange={(e) => up({ spent: e.target.value })} /></label>
          <div className="mediabtns">
            <label className={`drop mini ${receipts.length ? 'ok' : ''}`}>
              <input type="file" hidden multiple accept="image/jpeg,image/png,application/pdf" onChange={(e) => setReceipts(pickFiles(e, 10))} />
              <span>🧾 Чеки</span><span className="mono">{receipts.length ? `обрано: ${receipts.length}` : 'jpg / png / pdf, до 10'}</span>
            </label>
            <label className={`drop mini ${photos.length ? 'ok' : ''}`}>
              <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhotos(pickFiles(e, 10))} />
              <span>📷 Фото купленого</span><span className="mono">{photos.length ? `обрано: ${photos.length}` : 'до 10'}</span>
            </label>
          </div>
          <button className={`btn pri wide ${busy ? 'busy' : ''}`} disabled={!!busy || !f.goal_id || f.body.trim().length < 10 || f.spent === ''} onClick={publish}>
            {busy ? 'Публікуємо…' : 'Опублікувати звіт'}
          </button>
          <p className="mu xs">Метадані (гео, пристрій) з фото стираються автоматично.</p>
        </>
      )}
    </Modal>
  );
}
