'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { copyText } from '@/lib/format';
import { ACCENTS } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { Soldier } from '@/lib/types';

/**
 * Stream Kit — одна плашка для OBS, Streamlabs, TikTok Live Studio та інших програм для стріму.
 * Нічого зайвого: налаштування → готовий URL → превʼю. QR у плашці — мініатюрний, за бажанням.
 */
export default function StreamKitPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [callsign, setCallsign] = useState('');
  const [origin, setOrigin] = useState('');
  const [accent, setAccent] = useState('');
  const [size, setSize] = useState(1);
  const [qr, setQr] = useState(true);
  const [text, setText] = useState('');
  const toast = useToast();

  useEffect(() => { params.then((p) => setSlug(p.slug)); setOrigin(window.location.origin); }, [params]);
  useEffect(() => {
    if (!slug) return;
    api<Soldier>(`/soldiers/${slug}`).then((s) => setCallsign(s.callsign)).catch(() => {});
  }, [slug]);

  if (!slug) return <div className="wrap"><div className="spin" /></div>;

  const qs = new URLSearchParams({ accent, size: String(size), qr: qr ? '1' : '0', text });
  const url = `${origin}/overlay/${slug}?${qs}`;
  const copy = async () => ((await copyText(url)) ? toast('URL плашки скопійовано') : toast('Не вдалося скопіювати'));

  return (
    <div className="wrap kit">
      <header className="kit-head">
        <span className="mono">Stream Kit</span>
        <h2>{callsign || slug}</h2>
      </header>

      <div className="kit-grid">
        <section className="card pad col">
          <span className="mono">Налаштування плашки</span>

          <div className="col" style={{ gap: 6 }}>
            <span className="kit-label">Акцент</span>
            <div className="kit-swatches">
              <button type="button" className={`kit-sw kit-auto ${!accent ? 'on' : ''}`} onClick={() => setAccent('')} aria-label="Як у профілі" title="Як у профілі">A</button>
              {ACCENTS.map((c) => (
                <button key={c} type="button" className={`kit-sw ${accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setAccent(c)} aria-label={`Акцент ${c}`} />
              ))}
              <label className="kit-sw kit-custom" title="Свій колір">
                <input type="color" value={accent || '#d6c47c'} onChange={(e) => setAccent(e.target.value)} aria-label="Свій колір" />
              </label>
            </div>
          </div>

          <div className="col" style={{ gap: 6 }}>
            <span className="kit-label">Розмір</span>
            <div className="seg">
              {[[0.8, 'S'], [1, 'M'], [1.4, 'L']].map(([v, n]) => (
                <button key={n as string} className={size === v ? 'on' : ''} onClick={() => setSize(v as number)}>{n}</button>
              ))}
            </div>
          </div>

          <label className="kit-toggle">
            <input type="checkbox" checked={qr} onChange={(e) => setQr(e.target.checked)} />
            <span><b className="sm">QR-код</b><span className="mu xs"> — мініатюрний, веде на сторінку</span></span>
          </label>

          <label className="col" style={{ gap: 6 }}>
            <span className="kit-label">Напис <span className="mu">(необовʼязково)</span></span>
            <input maxLength={60} value={text} placeholder="Підтримай прямо зараз 👇" onChange={(e) => setText(e.target.value)} />
          </label>
        </section>

        <section className="card pad col">
          <span className="mono">Превʼю</span>
          <div className="kit-stage">
            {origin && <iframe key={url} src={url} title="Превʼю плашки" className="kit-frame" />}
          </div>

          <div className="kit-url">
            <code>{url}</code>
            <button className="btn pri" onClick={copy}>Копіювати URL</button>
          </div>

          <ol className="kit-steps">
            <li><b>OBS:</b> «Джерела» → «+» → «Браузер», вставте URL, ширина 420, висота 200.</li>
            <li><b>Streamlabs, TikTok Live Studio:</b> додайте веб-джерело або браузер із цим URL.</li>
            <li>Плашка оновлюється сама, коли ви міняєте налаштування: достатньо оновити джерело.</li>
          </ol>
        </section>
      </div>

      <p className="mu xs" style={{ marginTop: 12 }}>Сторінка для <Link href={`/cabinet?tab=stream`}>анонсу стріму</Link> — налаштовується в кабінеті.</p>
    </div>
  );
}
