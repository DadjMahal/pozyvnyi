'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', h);
    // сторінка під модалкою не скролиться; фокус — у вікно (Esc і Tab працюють одразу)
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.current?.focus();
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, []);
  return (
    // mousedown, а не click: виділення тексту з відпусканням поза вікном його не закриває
    <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={sheet}>
        <div className="mh"><span className="mono">{title}</span><button className="x" onClick={onClose} aria-label="Закрити">✕</button></div>
        {children}
      </div>
    </div>
  );
}
