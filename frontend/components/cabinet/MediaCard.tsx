'use client';
import { useRef, useState, type ChangeEvent } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import CropModal from './CropModal';

const KINDS = [
  { kind: 'avatar', n: 'Аватарка', hint: 'коло · кадр 1:1', aspect: 1, round: true, outW: 512, outH: 512 },
  { kind: 'backdrop', n: 'Підложка адреси', hint: 'смужка · кадр 4:1', aspect: 4, round: false, outW: 1600, outH: 400 },
  { kind: 'cover', n: 'Обкладинка (фон сторінки)', hint: 'кадр 16:9', aspect: 16 / 9, round: false, outW: 1920, outH: 1080 },
] as const;
type Kind = (typeof KINDS)[number];

/** Завантаження фото профілю з кропом. kinds — які рядки показувати. */
export default function MediaCard({ me, onDone, kinds, title = 'Фото профілю', compact = false }: {
  me: Me; onDone: () => void; kinds?: readonly string[]; title?: string; compact?: boolean;
}) {
  const toast = useToast();
  const [crop, setCrop] = useState<{ file: File; k: Kind } | null>(null);
  const [busyKind, setBusyKind] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const pendingKind = useRef<Kind | null>(null);

  const shown = KINDS.filter((k) => !kinds || kinds.includes(k.kind));
  const urlOf = (kind: string) => (kind === 'avatar' ? me.avatarUrl : kind === 'backdrop' ? me.backdropUrl : me.coverUrl);

  const choose = (k: Kind) => { pendingKind.current = k; pick.current?.click(); };
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    const k = pendingKind.current;
    if (f && k) setCrop({ file: f, k });
  };

  // помилка аплоаду прилітає в CropModal (він лишає кроп відкритим і показує її)
  const upload = async (blob: Blob) => {
    if (!crop) return;
    const kind = crop.k.kind;
    setBusyKind(kind);
    const fd = new FormData();
    fd.append('file', blob, `${kind}.jpg`);
    try {
      await api(`/me/media/${kind}`, { method: 'POST', form: fd });
      setCrop(null);
      onDone();
      toast(`${crop.k.n}: оновлено`, 'ok');
    } finally { setBusyKind(null); }
  };

  const remove = async (k: Kind) => {
    if (!window.confirm(`Прибрати «${k.n}»?`)) return;
    setBusyKind(k.kind);
    try { await api(`/me/media/${k.kind}`, { method: 'DELETE' }); onDone(); toast(`${k.n}: прибрано`, 'info'); }
    catch (e) { toast((e as Error).message, 'err'); }
    finally { setBusyKind(null); }
  };

  return (
    <div className={`card pad mediacard${compact ? ' incard' : ''}`}>
      {!compact && title ? <span className="mono">{title}</span> : null}
      <input ref={pick} type="file" accept="image/*" hidden onChange={onFile} />
      {shown.map((k) => {
        const url = urlOf(k.kind);
        const busy = busyKind === k.kind;
        return (
          <div key={k.kind} className={`mediarow${busy ? ' is-busy' : ''}`}>
            <button type="button" className={`mthumb ${k.round ? 'rnd' : ''}`} aria-label={url ? `Замінити: ${k.n}` : `Завантажити: ${k.n}`}
              style={url ? { backgroundImage: `url(${url})` } : undefined} onClick={() => choose(k)}>{!url && '＋'}</button>
            <div className="grow"><b className="sm">{k.n}</b><div className="mu xs">{url ? 'змінити або прибрати' : k.hint}</div></div>
            <button className="btn sm" onClick={() => choose(k)} disabled={busy}>{url ? 'Замінити' : 'Завантажити'}</button>
            {url && <button className="x" onClick={() => remove(k)} disabled={busy} aria-label={`Прибрати: ${k.n}`}>✕</button>}
          </div>
        );
      })}
      {crop && (
        <CropModal file={crop.file} aspect={crop.k.aspect} round={crop.k.round} outW={crop.k.outW} outH={crop.k.outH}
          title={`Кадрування · ${crop.k.n}`} onCancel={() => setCrop(null)} onSave={upload} />
      )}
    </div>
  );
}
