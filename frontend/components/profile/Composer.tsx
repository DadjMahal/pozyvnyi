'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { money, opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Soldier } from '@/lib/types';
import Modal from '../Modal';
import { BusyButton, useObjectUrls } from '../ui';

/** Новий пост: текст + до 6 фото/відео з превʼю. Гео/EXIF сервер стирає сам. */
export function PostComposer({ s, onClose, onDone }: { s: Soldier; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const urls = useObjectUrls(files);
  const opsec = opsecCheck(body);
  return (
    <Modal title={`Новий пост · ${s.callsign}`} onClose={onClose}>
      <label>Що відбувається?
        <textarea rows={6} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Пост з фронту — без географії і номерів частин…" />
      </label>
      {opsec && <div className="chint bad">🛡 Схоже на {opsec}. Приберіть, перш ніж публікувати.</div>}
      <label className="drop">
        <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4"
          onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])].slice(0, 6)); e.target.value = ''; }} />
        <span>📷 Додати фото / відео</span><span className="mono">до 6 файлів · {files.length}/6</span>
      </label>
      {files.length > 0 && (
        <div className="thumbs">
          {files.map((f, i) => (
            <span key={`${f.name}${i}`} className="pvthumb">
              {f.type.startsWith('video') ? <video src={urls[i]} muted /> : <img src={urls[i]} alt="" />}
              <button className="x" aria-label="Прибрати" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
            </span>
          ))}
        </div>
      )}
      <BusyButton className="btn pri wide" busyText={files.length ? 'Завантажуємо медіа…' : 'Публікуємо…'}
        disabled={!!opsec || (body.trim().length < 3 && !files.length)}
        onClick={async () => {
          const fd = new FormData();
          fd.append('body', body);
          files.forEach((f) => fd.append('media[]', f));
          await api('/me/posts', { method: 'POST', form: fd });
          toast('Пост опубліковано', 'ok'); onDone(); onClose();
        }}>Опублікувати</BusyButton>
      <p className="mu xs">Гео і метадані з фото/відео стираються автоматично (безпека).</p>
    </Modal>
  );
}

/** Звіт по збору: закриває збір і піднімає довіру */
export function ReportComposer({ s, onClose, onDone }: { s: Soldier; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const reported = new Set(s.reports.map((r) => r.goalId));
  const goals = s.goals.filter((g) => !reported.has(g.id));
  const [f, setF] = useState({ goal_id: String(goals[0]?.id ?? ''), title: '', body: '', spent: '' });
  const [receipts, setReceipts] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const goal = goals.find((g) => String(g.id) === f.goal_id);
  const ok = !!f.goal_id && f.body.trim().length >= 10 && f.spent !== '';
  return (
    <Modal title={`Звіт · ${s.callsign}`} onClose={onClose}>
      {!goals.length ? <p className="mu">Немає зборів без звіту. Створіть збір у кабінеті → «Про мене та збори».</p> : <>
        <p className="mu sm">Звіт закриває збір і піднімає рейтинг довіри. Чек — найкращий доказ.</p>
        <label>Збір
          <select value={f.goal_id} onChange={(e) => setF({ ...f, goal_id: e.target.value })}>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.title} · {money(g.raised)}{g.closed ? ' (закрито)' : ''}</option>)}
          </select>
        </label>
        <label>Заголовок <span className="mu">(необов&apos;язково)</span><input value={f.title} maxLength={120} placeholder={goal?.title ?? 'Звіт по збору'} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>Що куплено — деталі
          <textarea rows={5} maxLength={5000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder="Що, де, за скільки… (мін. 10 символів)" />
        </label>
        <label>Витрачено, ₴<input type="number" inputMode="decimal" min={0} value={f.spent} placeholder={goal ? String(Math.round(goal.raised / 100)) : ''} onChange={(e) => setF({ ...f, spent: e.target.value })} /></label>
        <div className="grid2 tight">
          <label className={`drop ${receipts.length ? 'ok' : ''}`}>
            <input type="file" hidden multiple accept="image/jpeg,image/png,application/pdf" onChange={(e) => { setReceipts([...(e.target.files ?? [])].slice(0, 10)); e.target.value = ''; }} />
            <span>🧾 Чеки</span><span className="mono">{receipts.length ? `обрано: ${receipts.length}` : 'jpg/png/pdf до 10'}</span>
          </label>
          <label className={`drop ${photos.length ? 'ok' : ''}`}>
            <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { setPhotos([...(e.target.files ?? [])].slice(0, 10)); e.target.value = ''; }} />
            <span>📷 Фото покупки</span><span className="mono">{photos.length ? `обрано: ${photos.length}` : 'до 10'}</span>
          </label>
        </div>
        <BusyButton className="btn pri wide" busyText="Публікуємо…" disabled={!ok} onClick={async () => {
          const fd = new FormData();
          Object.entries(f).forEach(([key, v]) => v && fd.append(key, v));
          receipts.forEach((x) => fd.append('receipts[]', x));
          photos.forEach((x) => fd.append('photos[]', x));
          const r = await api<{ trustDelta: number }>('/me/reports', { method: 'POST', form: fd });
          toast(`Звіт опубліковано${r.trustDelta ? ` · довіра ${r.trustDelta > 0 ? '+' : ''}${r.trustDelta}` : ''}`, 'ok');
          onDone(); onClose();
        }}>Опублікувати звіт</BusyButton>
        {!receipts.length && <p className="mu xs">Без чека звіт отримає позначку «без чеків» і менше довіри.</p>}
      </>}
    </Modal>
  );
}
