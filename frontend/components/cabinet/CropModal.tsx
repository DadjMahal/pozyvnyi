'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKE, type PointerEvent as RPE } from 'react';
import Modal from '../Modal';

/** Внутрішня роздільна здатність кадру. Кадр = результат: що в рамці, те й збережеться. */
const W = 800;

/**
 * Кропер без залежностей.
 *  - Кадр = точна рамка результату (без «затемненої» області, яка б потрапляла у файл).
 *  - Драг, щипок (два пальці), колесо, слайдер і клавіші (стрілки, +/−, 0).
 *  - Попередження, якщо фото замале й результат розмиється.
 *  - Save чекає завершення аплоаду; помилка лишає кроп відкритим.
 */
export default function CropModal({ file, aspect = 1, round = false, outW, outH, title, onCancel, onSave }: {
  file: File; aspect?: number; round?: boolean; outW: number; outH: number; title: string;
  onCancel: () => void; onSave: (blob: Blob) => Promise<void>;
}) {
  const H = Math.round(W / aspect);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const zr = useRef(zoom); zr.current = zoom;

  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    let alive = true;
    const i = new Image();
    i.onload = () => alive && setImg(i);
    i.onerror = () => alive && setErr('Не вдалося відкрити це зображення. Спробуйте інший файл.');
    i.src = url;
    return () => { alive = false; };
  }, [url]);

  const fit = img ? Math.max(W / img.naturalWidth, H / img.naturalHeight) : 1;

  // межі: картинка не відходить від кадру (без порожніх країв)
  const clampOff = (o: { x: number; y: number }, z: number) => {
    if (!img) return o;
    const s = fit * z;
    const maxX = Math.max(0, (img.naturalWidth * s - W) / 2);
    const maxY = Math.max(0, (img.naturalHeight * s - H) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, o.x)), y: Math.min(maxY, Math.max(-maxY, o.y)) };
  };
  const setZ = (z: number) => {
    const nz = Math.min(4, Math.max(1, z));
    setZoom(nz);
    setOff((o) => clampOff(o, nz));
  };

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const s = fit * zoom;
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (W - w) / 2 + off.x, (H - h) / 2 + off.y, w, h);
  }, [img, fit, zoom, off, H]);

  // колесо миші — нативний слухач, щоб можна було preventDefault
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const h = (e: WheelEvent) => { e.preventDefault(); setZ(zr.current * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); };
    c.addEventListener('wheel', h, { passive: false });
    return () => c.removeEventListener('wheel', h);
  }, [img]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDown = (e: RPE<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: zr.current };
    }
    setDragging(true);
  };
  const onMove = (e: RPE<HTMLCanvasElement>) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const k = W / e.currentTarget.getBoundingClientRect().width; // екранні px → px кадру
    if (pts.current.size === 1) {
      const dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY;
      setOff((o) => clampOff({ x: o.x + dx, y: o.y + dy }, zr.current));
    } else if (pts.current.size === 2 && pinch.current) {
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...pts.current.values()];
      setZ(pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist);
    }
  };
  const onUp = (e: RPE<HTMLCanvasElement>) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (pts.current.size === 0) setDragging(false);
  };

  const onKey = (e: RKE<HTMLCanvasElement>) => {
    const step = 12;
    const mv = (dx: number, dy: number) => { e.preventDefault(); setOff((o) => clampOff({ x: o.x + dx, y: o.y + dy }, zr.current)); };
    switch (e.key) {
      case 'ArrowLeft': return mv(-step, 0);
      case 'ArrowRight': return mv(step, 0);
      case 'ArrowUp': return mv(0, -step);
      case 'ArrowDown': return mv(0, step);
      case '+': case '=': e.preventDefault(); return setZ(zr.current * 1.15);
      case '-': e.preventDefault(); return setZ(zr.current / 1.15);
      case '0': e.preventDefault(); setZoom(1); setOff({ x: 0, y: 0 });
    }
  };

  // скільки пікселів результату на піксель джерела; >1.5 — розмиття
  const upscale = img ? fit * zoom * (outW / W) : 0;
  const blurry = upscale > 1.5;

  async function save() {
    if (!img || busy) return;
    setBusy(true); setErr('');
    try {
      const out = document.createElement('canvas');
      out.width = outW; out.height = outH;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Браузер не підтримує обробку зображень');
      const k = outW / W, s = fit * zoom * k;
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, (outW - w) / 2 + off.x * k, (outH - h) / 2 + off.y * k, w, h);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Не вдалося підготувати зображення');
      await onSave(blob);
    } catch (e) {
      setErr((e as Error).message || 'Не вдалося зберегти');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel} wide>
      <div className={`cropbox${round ? ' round' : ''}${dragging ? ' dragging' : ''}`} style={{ aspectRatio: String(aspect) }}>
        {!img && !err && <span className="sk cropsk" aria-hidden />}
        <canvas ref={canvas} width={W} height={H} tabIndex={0}
          role="img" aria-label="Кадрування: тягніть, щоб змістити; щипок або колесо — масштаб; стрілки — рух"
          style={{ opacity: img ? 1 : 0 }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey} />
        <span className="crop-grid" aria-hidden />
        <span className="crop-frame" aria-hidden />
        {err && <div className="cropwarn" role="alert">{err}</div>}
      </div>
      <div className="cropbar">
        <button className="btn sm" onClick={() => setZ(zoom / 1.2)} disabled={!img || busy} aria-label="Віддалити">−</button>
        <input type="range" min={1} max={4} step={0.01} value={zoom} disabled={!img || busy} aria-label="Масштаб"
          onChange={(e) => setZ(Number(e.target.value))} />
        <button className="btn sm" onClick={() => setZ(zoom * 1.2)} disabled={!img || busy} aria-label="Наблизити">+</button>
        <button className="btn sm" onClick={() => { setZoom(1); setOff({ x: 0, y: 0 }); }} disabled={!img || busy} title="Вписати повністю" aria-label="Вписати повністю">⤢</button>
      </div>
      <p className="mu xs">{round ? 'Аватар показується колом. ' : ''}Тягніть фото, щоб обрати ділянку. Що в рамці — те й збережеться.</p>
      {blurry && img && <p className="xs warnt">Фото замале для цього розміру, результат може розмитися. Краще завантажити більше.</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" onClick={onCancel} disabled={busy}>Скасувати</button>
        <button className={`btn pri grow${busy ? ' is-busy' : ''}`} disabled={!img || busy} onClick={save}>
          {busy ? <><i className="spinner" />Завантажуємо…</> : 'Обрати'}
        </button>
      </div>
    </Modal>
  );
}
