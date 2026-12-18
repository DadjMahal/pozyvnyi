'use client';
import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

/**
 * Зображення з анімованим плейсхолдером: шиммер до завантаження; якщо файл битий —
 * той самий шиммер замість іконки «зламаного зображення».
 */
export function Img({ className = '', onLoad, onError, ...p }: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null);
  const [st, setSt] = useState<'load' | 'ok' | 'err'>('load');
  useEffect(() => {
    setSt('load');
    const el = ref.current;
    if (el?.complete) setSt(el.naturalWidth > 0 ? 'ok' : 'err');
  }, [p.src]);
  if (st === 'err') return <span className={`sk imgfail ${className}`} role="img" aria-label={p.alt || 'зображення недоступне'} />;
  return (
    <img ref={ref} loading="lazy" decoding="async" {...p}
      className={`img ${st === 'ok' ? 'ld' : ''} ${className}`}
      onLoad={(e) => { setSt('ok'); onLoad?.(e); }}
      onError={(e) => { setSt('err'); onError?.(e); }} />
  );
}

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
