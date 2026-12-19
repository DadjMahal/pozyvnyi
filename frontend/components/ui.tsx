'use client';
import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

/**
 * Розміри і колір фото, які бекенд вшив у назву файлу: `…_{w}x{h}_{rrggbb}[_t].jpg`.
 * `_t` — поруч є мініатюра `…_t.s.jpg` (480 px) для малих екранів.
 */
export function photoMeta(src?: string | null) {
  const m = src?.match(/_(\d+)x(\d+)_([0-9a-f]{6})(_t)?\.jpg(?:\?.*)?$/);
  if (!m || !src) return null;
  return {
    w: Number(m[1]), h: Number(m[2]), color: `#${m[3]}`,
    small: m[4] ? src.replace(/_t\.jpg(\?.*)?$/, '_t.s.jpg$1') : null,
  };
}

type Props = ImgHTMLAttributes<HTMLImageElement> & { sizes?: string };

/**
 * Зображення з відомим розміром ще до завантаження: браузер резервує місце (aspect-ratio),
 * плейсхолдер має колір самого фото, а на малих екранах бере мініатюру (srcset).
 * Якщо файл битий — той самий плейсхолдер без іконки «зламаного зображення».
 */
export function Img({ className = '', src, alt = '', style, width, height, sizes, onLoad, onError, ...p }: Props) {
  const ssrc = typeof src === 'string' ? src : undefined;
  const meta = photoMeta(ssrc);
  const ref = useRef<HTMLImageElement>(null);
  const [st, setSt] = useState<'load' | 'ok' | 'err'>('load');
  useEffect(() => {
    setSt('load');
    const el = ref.current;
    if (el?.complete) setSt(el.naturalWidth > 0 ? 'ok' : 'err');
  }, [ssrc]);
  const ratio = meta ? { aspectRatio: `${meta.w} / ${meta.h}` } : undefined;
  if (st === 'err') return <span className={`sk imgfail ${className}`} role="img" aria-label={alt || 'зображення недоступне'} style={{ ...ratio, ...style }} />;
  return (
    <img ref={ref} src={src} alt={alt} loading="lazy" decoding="async" {...p}
      width={width ?? meta?.w} height={height ?? meta?.h}
      srcSet={meta?.small && ssrc ? `${meta.small} 480w, ${ssrc} ${meta.w}w` : undefined}
      sizes={meta?.small ? (sizes ?? '(max-width: 720px) 100vw, 640px') : undefined}
      style={{ ...(meta ? { ...ratio, backgroundColor: meta.color } : {}), ...style }}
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
