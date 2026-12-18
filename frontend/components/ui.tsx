'use client';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ImgHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { useToast } from '@/lib/toast';

type BusyProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  onClick: (e: MouseEvent<HTMLButtonElement>) => unknown | Promise<unknown>;
  busyText?: ReactNode;
  doneText?: ReactNode;
};

/**
 * Кнопка з відгуком: натиснув → спінер і блокування (без подвійних кліків) → ✓ на мить.
 * Помилку показує тостом сама. Повернути false з onClick — «без галочки» (напр. скасовано).
 */
export function BusyButton({ onClick, children, className = 'btn', busyText, doneText, disabled, ...rest }: BusyProps) {
  const toast = useToast();
  const [st, setSt] = useState<'idle' | 'busy' | 'done'>('idle');
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  async function run(e: MouseEvent<HTMLButtonElement>) {
    if (st === 'busy') return;
    setSt('busy');
    try {
      const r = await onClick(e);
      if (!alive.current) return;
      if (r === false || !doneText) { setSt('idle'); return; }
      setSt('done');
      setTimeout(() => alive.current && setSt('idle'), 1300);
    } catch (err) {
      if (alive.current) setSt('idle');
      toast((err as Error).message || 'Не вдалося виконати дію', 'err');
    }
  }
  return (
    <button type="button" {...rest} className={`${className}${st === 'busy' ? ' is-busy' : ''}${st === 'done' ? ' is-done' : ''}`}
      disabled={disabled || st === 'busy'} aria-busy={st === 'busy'} onClick={run}>
      {st === 'busy' ? <><i className="spinner" aria-hidden />{busyText ?? children}</> : st === 'done' ? <>✓ {doneText}</> : children}
    </button>
  );
}

/** Зображення з мерехтливим плейсхолдером до завантаження (і без вічної анімації після) */
export function Img({ className = '', onLoad, ...p }: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null);
  const [ok, setOk] = useState(false);
  useEffect(() => { if (ref.current?.complete) setOk(true); }, [p.src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img ref={ref} loading="lazy" decoding="async" {...p} className={`img ${ok ? 'ld' : ''} ${className}`}
      onLoad={(e) => { setOk(true); onLoad?.(e); }} onError={() => setOk(true)} />
  );
}

/** Скелетон-заглушка (ширина/висота — CSS) */
export const Sk = ({ w, h = 14, r, className = '' }: { w?: number | string; h?: number | string; r?: number; className?: string }) =>
  <span className={`sk ${className}`} style={{ width: w ?? '100%', height: h, borderRadius: r }} aria-hidden />;

/** Об'єктні URL для превʼю файлів без витоку пам'яті */
export function useObjectUrls(files: File[]) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    setUrls(u);
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, [files]);
  return urls;
}
