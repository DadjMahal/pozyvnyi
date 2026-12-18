'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../Modal';

type View = { cx: number; cy: number; zoom: number; rot: number }; // центр у пікселях фото, зум від «вписано», поворот у чвертях
const MAX_ZOOM = 5;
const PREVIEW_W = 800; // логічна ширина канви: чітко і на retina

/**
 * Кропер без залежностей. Канва = рівно той кадр, що збережеться (превʼю і експорт малює одна функція).
 * Керування: перетягування, коліщатко / щипок двома пальцями, слайдер, стрілки, поворот на 90°.
 */
export default function CropModal({ file, aspect = 1, outW, outH, title, round = false, onCancel, onSave }: {
  file: File; aspect?: number; outW: number; outH: number; title: string; round?: boolean;
  onCancel: () => void; onSave: (blob: Blob) => Promise<unknown> | void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [v, setV] = useState<View>({ cx: 0, cy: 0, zoom: 1, rot: 0 });
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const W = PREVIEW_W, H = Math.round(PREVIEW_W / aspect);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => { setImg(i); setV({ cx: i.naturalWidth / 2, cy: i.naturalHeight / 2, zoom: 1, rot: 0 }); };
    i.onerror = () => setErr('Не вдалося відкрити це фото. Спробуйте JPG, PNG або WebP.');
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /** Масштаб «вписано»: кадр повністю закритий фото (з урахуванням повороту) */
  const fit = useCallback((w: number, h: number, rot: number) => {
    if (!img) return 1;
    const [iw, ih] = rot % 2 ? [img.naturalHeight, img.naturalWidth] : [img.naturalWidth, img.naturalHeight];
    return Math.max(w / iw, h / ih);
  }, [img]);

  /** Тримаємо кадр у межах фото */
  const clamp = useCallback((n: View): View => {
    if (!img) return n;
    const zoom = Math.min(MAX_ZOOM, Math.max(1, n.zoom));
    const s = fit(W, H, n.rot) * zoom;
    const [hw, hh] = n.rot % 2 ? [H / 2 / s, W / 2 / s] : [W / 2 / s, H / 2 / s]; // половина видимої області в пікселях фото
    const lim = (c: number, half: number, size: number) => Math.min(Math.max(c, half), Math.max(half, size - half));
    return { ...n, zoom, cx: lim(n.cx, hw, img.naturalWidth), cy: lim(n.cy, hh, img.naturalHeight) };
  }, [img, fit, W, H]);

  const paint = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (!img) return;
    const s = fit(w, h, v.rot) * v.zoom;
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(w / 2, h / 2);
    ctx.rotate((v.rot * Math.PI) / 2);
    ctx.scale(s, s);
    ctx.drawImage(img, -v.cx, -v.cy);
    ctx.restore();
  }, [img, v, fit]);

  useEffect(() => { const ctx = canvas.current?.getContext('2d'); if (ctx) paint(ctx, W, H); }, [paint, W, H]);

  /** Зсув у пікселях канви → зсув центру в пікселях фото */
  const pan = useCallback((dx: number, dy: number) => setV((cur) => {
    const s = fit(W, H, cur.rot) * cur.zoom;
    const a = (-cur.rot * Math.PI) / 2, cos = Math.round(Math.cos(a)), sin = Math.round(Math.sin(a));
    return clamp({ ...cur, cx: cur.cx - (dx * cos - dy * sin) / s, cy: cur.cy - (dx * sin + dy * cos) / s });
  }), [fit, clamp, W, H]);
  const zoomBy = useCallback((k: number) => setV((cur) => clamp({ ...cur, zoom: cur.zoom * k })), [clamp]);

  // коліщатко: preventDefault працює лише з non-passive слухачем
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const h = (e: WheelEvent) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, [zoomBy]);

  const ratio = () => W / (canvas.current?.getBoundingClientRect().width || W); // екранні px → px канви
  function onMove(e: React.PointerEvent) {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const all = [...pts.current.values()];
    if (all.length === 2) { // щипок: зум за зміною відстані між пальцями
      const other = all.find((x) => x !== p)!;
      const before = Math.hypot(p.x - other.x, p.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) zoomBy(after / before);
    } else pan((e.clientX - p.x) * ratio(), (e.clientY - p.y) * ratio());
    p.x = e.clientX; p.y = e.clientY;
  }
  const onUp = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (!pts.current.size) setMoving(false); };

  async function save() {
    if (!img) return;
    setBusy(true);
    try {
      const out = document.createElement('canvas');
      out.width = outW; out.height = outH;
      paint(out.getContext('2d')!, outW, outH);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.9));
      if (blob) await onSave(blob);
    } finally { setBusy(false); }
  }

  // чи вистачає роздільності: скільки пікселів фото припадає на піксель результату
  const soft = img ? fit(outW, outH, v.rot) * v.zoom > 1.5 : false;

  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel}>
      {err ? <div className="err">{err}</div> : (
        <div className={`crop ${moving ? 'moving' : ''} ${round ? 'round' : ''}`} style={{ aspectRatio: `${W} / ${H}` }}>
          {!img && <span className="sk" style={{ position: 'absolute', inset: 0, height: 'auto' }} />}
          <canvas ref={canvas} width={W} height={H} tabIndex={0} aria-label="Область кадрування: тягніть фото, щоб обрати ділянку"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); setMoving(true); }}
            onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onDoubleClick={() => setV((c) => clamp({ ...c, zoom: c.zoom > 1.01 ? 1 : 2 }))}
            onKeyDown={(e) => {
              const d = ({ ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] } as Record<string, number[]>)[e.key];
              if (d) { e.preventDefault(); pan(d[0], d[1]); } else if (e.key === '+' || e.key === '=') zoomBy(1.1); else if (e.key === '-') zoomBy(1 / 1.1);
            }} />
          <div className="crop-guide" />
        </div>
      )}
      <div className="inl crop-ctl">
        <button type="button" className="btn sm" onClick={() => zoomBy(1 / 1.25)} disabled={!img || v.zoom <= 1} aria-label="Зменшити">−</button>
        <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={v.zoom} disabled={!img} aria-label="Масштаб"
          onChange={(e) => { const z = Number(e.target.value); setV((c) => clamp({ ...c, zoom: z })); }} />
        <button type="button" className="btn sm" onClick={() => zoomBy(1.25)} disabled={!img || v.zoom >= MAX_ZOOM} aria-label="Збільшити">+</button>
        <button type="button" className="btn sm" disabled={!img} title="Повернути на 90°" onClick={() => setV((c) => clamp({ ...c, rot: (c.rot + 1) % 4 }))}>⟳</button>
        <button type="button" className="btn sm" disabled={!img} title="Скинути" onClick={() => img && setV({ cx: img.naturalWidth / 2, cy: img.naturalHeight / 2, zoom: 1, rot: 0 })}>↺</button>
      </div>
      <p className="mu xs">Тягніть фото, щоб обрати ділянку; коліщатко або два пальці — масштаб. Збережеться рівно те, що в рамці{round ? ' (на сторінці аватар обрізається по колу)' : ''}.</p>
      {soft && <p className="xs" style={{ color: 'var(--warn)' }}>⚠ Замало пікселів для такого збільшення — результат буде розмитим.</p>}
      <div className="row">
        <button className="btn" disabled={busy} onClick={onCancel}>Скасувати</button>
        <button className={`btn pri ${busy ? 'busy' : ''}`} style={{ flex: 1 }} disabled={busy || !img} onClick={save}>{busy ? 'Зберігаємо…' : 'Зберегти'}</button>
      </div>
    </Modal>
  );
}
