'use client';
import { useEffect, useRef, type ReactNode } from 'react';

/** Модалка: на мобільних — шторка знизу; Esc і клік по фону закривають; фокус і скрол сторінки керовані */
export default function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', h);
    document.body.classList.add('modal-open');
    sheet.current?.querySelector<HTMLElement>('input,textarea,select,button:not(.x)')?.focus({ preventScroll: true });
    return () => { window.removeEventListener('keydown', h); document.body.classList.remove('modal-open'); prev?.focus?.(); };
  }, []);
  return (
    <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className={`sheet${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><span className="mono">{title}</span><button className="x" onClick={onClose} aria-label="Закрити">✕</button></div>
        {children}
      </div>
    </div>
  );
}
