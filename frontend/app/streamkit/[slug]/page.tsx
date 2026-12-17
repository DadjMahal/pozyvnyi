'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';

/**
 * Stream Kit для стрімерів: оверлей для OBS/TikTok Live Studio + QR.
 * Кастомізація: акцентний колір, розмір, QR, текст-заклик.
 */
export default function StreamKitPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [accent, setAccent] = useState('');
  const [size, setSize] = useState(1);
  const [qr, setQr] = useState(true);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState('');
  const { user } = useAuth();

  // slug із params (Promise у Next 15)
  useEffect(() => { params.then((p) => setSlug(p.slug)); }, [params]);

  if (!slug) return <div className="wrap"><div className="spin" /></div>;

  const qs = new URLSearchParams({ accent, size: String(size), qr: qr ? '1' : '0', text });
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const overlayUrl = `${origin}/overlay/${slug}?${qs}`;
  const pageUrl = `${origin}/${slug}`;

  const copy = (t: string, k: string) => { navigator.clipboard.writeText(t).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500); }); };

  return (
    <div className="wrap">
      <h1>Stream Kit · <Link href={`/${slug}`}>{slug}</Link></h1>
      <p className="mu">Додай оверлей у TikTok Live Studio / OBS як «джерело → браузер», встав скопійований URL. Донатори сканують QR прямо зі стріму.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16 }}>
        <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label>Акцентний колір<input type="color" value={accent || '#d6c47c'} onChange={(e) => setAccent(e.target.value)} /></label>
          <label>Розмір: ×{size}<input type="range" min={0.7} max={2} step={0.1} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
          <label className="row"><input type="checkbox" checked={qr} onChange={(e) => setQr(e.target.checked)} /> Показувати QR-код</label>
          <label>Текст-заклик<input maxLength={90} value={text} placeholder="Підтримай прямо зараз 👇" onChange={(e) => setText(e.target.value)} /></label>
          <button className="btn pri wide" onClick={() => copy(overlayUrl, 'overlay')}>{copied === 'overlay' ? '✓ Скопійовано' : 'Копіювати URL оверлея'}</button>
          <button className="btn wide" onClick={() => copy(pageUrl, 'page')}>{copied === 'page' ? '✓ Скопійовано' : 'Копіювати посилання на сторінку'}</button>
          {user?.soldier?.slug === slug && <Link className="btn wide" href={`/${slug}`}>Моя сторінка ↗</Link>}
        </div>
        <div className="card pad">
          <span className="mono">Живий прев'ю</span>
          <div style={{ marginTop: 10, border: '1px dashed var(--ln2)', borderRadius: 10, minHeight: 320, background: 'repeating-conic-gradient(#222 0 25%, #2e2e2e 0 50%) 50%/24px 24px' }}>
            <iframe key={overlayUrl} src={overlayUrl} style={{ width: '100%', height: 300, border: 'none' }} title="overlay preview" />
          </div>
          <p className="mu xs">Шахівниця = прозорість. У стрімі оверлей ляже поверх відео.</p>
        </div>
      </div>
    </div>
  );
}
