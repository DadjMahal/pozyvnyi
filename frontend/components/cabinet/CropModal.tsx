'use client';
import { useEffect, useRef, useState } from 'react';
import Modal from '../Modal';

/**
 * Кропер без залежностей: фіксована рамка-маска (позамаскована область затемнена),
 * зум слайдером від 1× (вписано) до 4×, драг для панорамування з коректним клампом.
 */
export default function CropModal({
  file, aspect = 1, outW, outH, title, onCancel, onSave,
}: {
  file: File; aspect?: number; outW: number; outH: number; title: string;
  onCancel: () => void; onSave: (blob: Blob) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [fit, setFit] = useState(1);       // мінімальний зум (зображення вписано в рамку)
  const [zoom, setZoom] = useState(1);     // множник 1..4
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!img || !canvas.current) return;
    const c = canvas.current;
    const s = Math.max(c.width / img.width, c.height / img.height);
    setFit(s);
    setZoom(1);
    setOff({ x: 0, y: 0 });
  }, [img]);

  const scale = fit * zoom;

  // кламп: зображення не відрывається від рамки
  function clamp(o: { x: number; y: number }) {
    if (!img || !canvas.current) return o;
    const W = canvas.current.width, H = canvas.current.height;
    const w = img.width * scale, h = img.height * scale;
    const maxX = Math.max(0, (w - W) / 2);
    const maxY = Math.max(0, (h - H) / 2);
    return { x: Math.max(-maxX, Math.min(o.x, maxX)), y: Math.max(-maxY, Math.min(o.y, maxY)) };
  }

  function draw() {
    const c = canvas.current;
    if (!c || !img) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    // чорний фон + зображення
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, (c.width - w) / 2 + off.x, (c.height - h) / 2 + off.y, w, h);
  }

  useEffect(() => { draw(); }, [img, scale, off]);

  async function save() {
    if (!img || !canvas.current) return;
    setBusy(true);
    try {
      const out = document.createElement('canvas');
      out.width = outW; out.height = outH;
      const ctx = out.getContext('2d')!;
      const k = outW / canvas.current.width;
      const w = img.width * scale * k, h = img.height * scale * k;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, (outW - w) / 2 + off.x * k, (outH - h) / 2 + off.y * k, w, h);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.9));
      if (blob) onSave(blob);
    } finally { setBusy(false); }
  }

  const H = Math.round(400 / aspect);

  return (
    <Modal title={title} onClose={onCancel}>
      <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden' }}>
        <canvas
          ref={canvas}
          width={400}
          height={H}
          style={{ width: '100%', display: 'block', cursor: 'grab', touchAction: 'none' }}
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            setOff(clamp({ x: off.x + (e.clientX - drag.current.x), y: off.y + (e.clientY - drag.current.y) }));
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => { drag.current = null; }}
        />
        {/* рамка-маска поверх канвасу: видно, що саме обирається */}
        <div style={{
          position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, margin: 'auto',
          width: '82%', height: '82%', pointerEvents: 'none',
          boxShadow: '0 0 0 9999px rgba(0,0,0,.45)',
          border: '2px dashed var(--ac, #d6c47c)', borderRadius: aspect === 1 ? '50%' : 0,
        }} />
      </div>
      <div className="inl" style={{ marginTop: 12 }}>
        <span className="mu sm">зум</span>
        <input type="range" min={1} max={4} step={0.01} value={zoom} className="cropzoom"
          onChange={(e) => { const z = Number(e.target.value); setZoom(z); setOff(clamp(off)); }} style={{ flex: 1 }} />
        <span className="mono sm">×{zoom.toFixed(2)}</span>
        <button type="button" className="btn sm" title="Повернути у вписаний вигляд" onClick={() => { setZoom(1); setOff({ x: 0, y: 0 }); }}>↺</button>
      </div>
      <p className="mu xs">1× — усе фото вписано в рамку. Тягни фото, щоб обрати ділянку; поза рамкою затемнено і не потрапить у результат.</p>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" onClick={onCancel}>Скасувати</button>
        <button className="btn pri" style={{ flex: 1 }} disabled={busy || !img} onClick={save}>{busy ? 'Готуємо…' : 'Обрати'}</button>
      </div>
    </Modal>
  );
}
