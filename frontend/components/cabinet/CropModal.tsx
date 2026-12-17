'use client';
import { useEffect, useRef, useState } from 'react';
import Modal from '../Modal';

/**
 * Кропер без зовнішніх залежностей: панорамування драгом, зум слайдером,
 * маска (круг для аватарки/підложки, прямокутник для обкладинки).
 * Експорт у JPEG заданого розміру через canvas.
 */
export default function CropModal({
  file, aspect = 1, round = false, outW, outH, title, onCancel, onSave,
}: {
  file: File; aspect?: number; round?: boolean; outW: number; outH: number; title: string;
  onCancel: () => void; onSave: (blob: Blob) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [scale, setScale] = useState(1);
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

  // мінімальний зум, щоб заповнити рамку
  useEffect(() => {
    if (!img || !canvas.current) return;
    const c = canvas.current, W = c.width, H = c.height;
    const fit = Math.max(W / img.width, H / img.height);
    setScale(fit);
    setOff({ x: 0, y: 0 });
  }, [img]);

  function draw() {
    const c = canvas.current;
    if (!c || !img) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, (c.width - w) / 2 + off.x, (c.height - h) / 2 + off.y, w, h);
  }

  useEffect(() => { draw(); }, [img, scale, off]);

  function clamp(o: { x: number; y: number }) {
    if (!img || !canvas.current) return o;
    const W = canvas.current.width, H = canvas.current.height;
    const w = img.width * scale / 2, h = img.height * scale / 2;
    return {
      x: Math.max(-(img.width * scale) / 2 + W / 2 - (W / 2 - Math.min(W / 2, w)), Math.min(o.x, (img.width * scale) / 2 - W / 2 + (W / 2 - Math.min(W / 2, w)))),
      y: Math.max(-(img.height * scale) / 2 + H / 2, Math.min(o.y, (img.height * scale) / 2 - H / 2)),
    };
  }

  async function save() {
    if (!img || !canvas.current) return;
    setBusy(true);
    try {
      const out = document.createElement('canvas');
      out.width = outW; out.height = outH;
      const ctx = out.getContext('2d')!;
      // масштаб переносимо: показ і вихід мають однаковий aspect
      const k = outW / canvas.current.width;
      const w = img.width * scale * k, h = img.height * scale * k;
      ctx.drawImage(img, (outW - w) / 2 + off.x * k, (outH - h) / 2 + off.y * k, w, h);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.88));
      if (blob) onSave(blob);
    } finally { setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onCancel}>
      <canvas
        ref={canvas}
        width={400}
        height={Math.round(400 / aspect)}
        style={{ width: '100%', borderRadius: 8, cursor: 'grab', touchAction: 'none', display: 'block' }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!drag.current) return; setOff(clamp({ x: off.x + (e.clientX - drag.current.x), y: off.y + (e.clientY - drag.current.y) })); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={() => { drag.current = null; }}
      />
      <div className="inl" style={{ marginTop: 10 }}>
        <span className="mu sm">зум</span>
        <input type="range" min={scale * 0.98 || 1} max={(scale || 1) * 4} step={scale * 0.02 || 0.02} defaultValue={scale}
          onChange={(e) => setScale(Number(e.target.value))} style={{ flex: 1 }} />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={onCancel}>Скасувати</button>
        <button className="btn pri" style={{ flex: 1 }} disabled={busy || !img} onClick={save}>{busy ? 'Готуємо…' : 'Обрати'}</button>
      </div>
    </Modal>
  );
}
