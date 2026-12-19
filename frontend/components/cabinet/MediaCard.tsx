'use client';
import { confirmDialog } from '../ConfirmDialog';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/toast';
import type { Me } from '@/lib/types';
import CropModal from './CropModal';

const KINDS = [
  { kind: 'avatar', n: 'Аватарка', hint: 'квадрат 1:1 · 512×512', outW: 512, outH: 512 },
  { kind: 'backdrop', n: 'Підложка (смужка адреси)', hint: '4:1 · 1600×400 — фон смужки «pozyvnyi.ua/…»', outW: 1600, outH: 400 },
  { kind: 'cover', n: 'Обкладинка (фон сторінки)', hint: '16:9 · 1920×1080 — фон усієї сторінки', outW: 1920, outH: 1080 },
  { kind: 'share', n: 'Мініатюра для соцмереж', hint: '1.9:1 · 1200×630 — картка при шерингу', outW: 1200, outH: 630 },
] as const;
type Kind = (typeof KINDS)[number];
export type MediaKind = Kind['kind'];

/** Завантаження медіа з канвас-кропом. kinds обирає, які рядки показувати. */
export default function MediaCard({ me, onDone, kinds, title, compact = false }: {
  me: Me; onDone: () => unknown; kinds: readonly MediaKind[]; title?: string; compact?: boolean;
}) {
  const { busy, run } = useAction();
  const [crop, setCrop] = useState<{ file: File; k: Kind } | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const pending = useRef<Kind>(KINDS[0]);

  const choose = (k: Kind) => { pending.current = k; pick.current?.click(); };
  const save = (blob: Blob) => run(crop!.k.kind, async () => {
    const fd = new FormData();
    fd.append('file', blob, `${crop!.k.kind}.jpg`);
    await api(`/me/media/${crop!.k.kind}`, { method: 'POST', form: fd });
    await onDone();
    setCrop(null);
  }, 'Зображення оновлено ✓');
  const remove = async (k: Kind) => {
    if (!(await confirmDialog(`Видалити: ${k.n.toLowerCase()}?`, 'Видалити'))) return;
    run(k.kind, async () => { await api(`/me/media/${k.kind}`, { method: 'DELETE' }); await onDone(); }, 'Видалено');
  };

  return (
    <div className={compact ? '' : 'card pad'}>
      {!compact && title ? <span className="mono">{title}</span> : null}
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCrop({ file: f, k: pending.current }); }} />
      {KINDS.filter((k) => kinds.includes(k.kind)).map((k) => {
        const url = me[`${k.kind}Url` as const];
        const on = busy === k.kind;
        return (
          <div key={k.kind} className="mediarow">
            <button type="button" className={`mthumb ${k.kind === 'avatar' ? 'rnd' : ''} ${on ? 'sk' : ''}`} title={url ? 'Замінити' : 'Завантажити'} disabled={on}
              style={url ? { backgroundImage: `url(${url})` } : undefined} onClick={() => choose(k)}>{!url && !on && '＋'}</button>
            <div className="grow"><b className="sm">{k.n}</b><div className="mu xs">{k.hint}</div></div>
            <button className={`btn sm ${on ? 'busy' : ''}`} disabled={on} onClick={() => choose(k)}>{url ? 'Замінити' : 'Завантажити'}</button>
            {url && <button className="btn sm" disabled={on} onClick={() => remove(k)} aria-label={`Видалити: ${k.n}`}>✕</button>}
          </div>
        );
      })}
      {crop && <CropModal file={crop.file} aspect={crop.k.outW / crop.k.outH} outW={crop.k.outW} outH={crop.k.outH} round={crop.k.kind === 'avatar'}
        title={`Кадрування · ${crop.k.n}`} onCancel={() => setCrop(null)} onSave={save} />}
    </div>
  );
}
