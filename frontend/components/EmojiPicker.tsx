'use client';
import { useEffect, useRef, useState } from 'react';

const EMOJI = [
  '🇺🇦', '🪖', '🔥', '💪', '🫡', '🎯', '🚁', '🛡️', '⚔️', '🎖️',
  '🍕', '🍜', '☕', '🫓', '🍔', '🍫', '🍩', '🥤',
  '🚑', '🩹', '💊', '🩺', '🧤', '🥾', '🧭', '🔋', '📡', '🛠️',
  '⭐', '💛', '🎁', '🙏', '😅', '😎', '🤝', '⚡', '🎮', '🐶',
];

/** Легкий emoji-пікер без залежностей: кнопка + поповер-сітка. */
export default function EmojiPicker({ value, onChange, placeholder = '😊' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  return (
    <div className="emojipick" ref={box}>
      <button type="button" className="ep-btn" title="Обрати емодзі" onClick={() => setOpen(!open)}>
        <span>{value || placeholder}</span>
      </button>
      {open && (
        <div className="ep-pop">
          {EMOJI.map((e) => (
            <button key={e} type="button" className="ep-item" onClick={() => { onChange(e); setOpen(false); }}>{e}</button>
          ))}
        </div>
      )}
    </div>
  );
}
