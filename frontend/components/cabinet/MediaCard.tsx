'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import CropModal from './CropModal';

const KINDS = [
  { kind: 'avatar', n: 'Аватарка', hint: 'круглий кроп 1:1 · 512×512', aspect: 1, round: true, outW: 512, outH: 512 },
  { kind: 'backdrop', n: 'Підложка за аватаркою', hint: 'квадрат 1:1 · 640×640', aspect: 1, round: true, outW: 640, outH: 640 },
  { kind: 'cover', n: 'Обкладинка сторінки', hint: 'широкий кроп 4:1 · 1600×400', aspect: 4, round: false, outW: 1600, outH: 400 },
  { kind: 'share', n: 'Мініатюра для соцмереж', hint: 'кроп 1.9:1 · 1200×630 — для шерингу', aspect: 1200 / 630, round: false, outW: 1200, outH: 630 },
] as const;

/** Завантаження медіа з канвас-кропом. kinds обирає, які рядки показувати. */
export default function MediaCard({ me, onDone, kinds, title = 'Фото профілю', compact = false }: {
  me: Me; onDone: () => void; kinds?: readonly string[]; title?: string; compact?: boolean;
}) {
  const toast = useToast();
  const [crop, setCrop] = useState<{ file: File; kind: string; aspect: number; round: boolean; outW: number; outH: number } | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const pendingKind = useRef<string>('');

  function choose(kind: string) {
    pendingKind.current = kind;
    pick.current?.click();
  }

  async function save(blob: Blob) {
    const kind = pendingKind.current;
    if (!crop || !kind) return;
    const fd = new FormData();
    fd.append('file', blob, `${kind}.jpg`);
    try {
      await api(`/me/media/${kind}`, { method: 'POST', form: fd });
      setCrop(null);
      onDone();
      toast('Зображення оновлено');
    } catch (e) { toast((e as Error).message); }
  }

  async function remove(kind: string) {
    try { await api(`/me/media/${kind}`, { method: 'DELETE' }); onDone(); toast('Видалено'); }
    catch (e) { toast((e as Error).message); }
  }

  const shown = KINDS.filter((k) => !kinds || kinds.includes(k.kind));

  return (
    <div className="card pad" style={compact ? { border: 'none', padding: 0, background: 'transparent' } : undefined}>
      {!compact && <span className="mono">{title}</span>}
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          const k = KINDS.find((x) => x.kind === pendingKind.current)!;
          setCrop({ file: f, kind: k.kind, aspect: k.aspect, round: k.round, outW: k.outW, outH: k.outH });
        }} />
      {shown.map((k) => {
        const url = k.kind === 'avatar' ? me.avatarUrl : k.kind === 'backdrop' ? me.backdropUrl : k.kind === 'share' ? (me as Me & { shareUrl?: string }).shareUrl : me.coverUrl;
        return (
          <div key={k.kind} className={`mediarow${compact ? ' incard' : ''}`}>
            <span className={`mthumb ${k.round ? 'rnd' : ''}`} style={url ? { backgroundImage: `url(${url})` } : undefined}>{!url && '＋'}</span>
            <div className="grow"><b className="sm">{k.n}</b><div className="mu xs">{k.hint}</div></div>
            <button className="btn sm" onClick={() => choose(k.kind)}>{url ? 'Замінити' : 'Завантажити'}</button>
            {url && <button className="btn sm" onClick={() => remove(k.kind)}>✕</button>}
          </div>
        );
      })}
      {crop && <CropModal file={crop.file} aspect={crop.aspect} round={crop.round} outW={crop.outW} outH={crop.outH}
        title={`Кроп · ${KINDS.find((x) => x.kind === crop.kind)!.n}`} onCancel={() => setCrop(null)} onSave={save} />}
    </div>
  );
}
