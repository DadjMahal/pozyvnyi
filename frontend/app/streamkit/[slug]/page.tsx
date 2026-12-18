'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { copyText, time } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Soldier } from '@/lib/types';

const PF = { tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube', instagram: 'Instagram', other: 'платформі' } as const;

/**
 * Stream Kit — для зовнішніх платформ (TikTok, Twitch, YouTube): коротке посилання на сторінку,
 * готові тексти для опису й закріпленого коментаря, анонс стріму і оверлей для OBS / Live Studio.
 */
export default function StreamKitPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [s, setS] = useState<Soldier | null>(null);
  const [origin, setOrigin] = useState('');
  const [accent, setAccent] = useState('');
  const [size, setSize] = useState(1);
  const [qr, setQr] = useState(false);
  const [text, setText] = useState('');
  const toast = useToast();

  useEffect(() => { params.then((p) => setSlug(p.slug)); setOrigin(window.location.origin); }, [params]);
  useEffect(() => { if (slug) api<Soldier>(`/soldiers/${slug}`).then(setS).catch(() => setS(null)); }, [slug]);

  if (!slug) return <div className="wrap"><div className="spin" /></div>;

  const host = origin.replace(/^https?:\/\//, '');
  const profile = `${origin}/${slug}`;
  const who = s?.callsign ?? slug;
  const ann = s?.stream ?? null;
  const when = ann ? time(ann.at) : '';
  const pf = ann ? PF[ann.platform] : '';
  const copy = async (t: string, ok = 'Скопійовано') => (await copyText(t)) ? toast(ok) : toast('Не вдалося скопіювати');

  const qs = new URLSearchParams({ accent, size: String(size), qr: qr ? '1' : '0', text });
  const overlayUrl = `${origin}/overlay/${slug}?${qs}`;

  // тексти під платформи — з посиланням на сторінку і, якщо є, з анонсом
  const blocks: { platform: string; items: { label: string; value: string }[] }[] = [
    { platform: 'TikTok', items: [
      { label: 'Опис профілю (біо)', value: `Донат військовим напряму, кожна гривня зі звітом → ${host}/${slug}` },
      { label: 'Закріплений коментар', value: `🔴 ${ann ? `Анонс: ${ann.title}` : `Підтримати ${who}`} → ${profile}` },
      { label: 'Опис live', value: ann ? `${ann.title} · ${when}\n${profile}` : `${who} · ${profile}` },
    ] },
    { platform: 'Twitch', items: [
      { label: 'Назва стріму (до 140)', value: (ann ? ann.title : `${who} · підтримати → ${host}/${slug}`).slice(0, 140) },
      { label: 'Панель «Підтримати»', value: `Донат військовим напряму: ${profile}` },
      { label: 'Повідомлення в чаті', value: `Підтримати ${who}: ${profile}` },
    ] },
    { platform: 'YouTube', items: [
      { label: 'Опис трансляції', value: `${ann?.title ?? who}${ann ? `\nПочаток: ${when}` : ''}\nПідтримати напряму: ${profile}` },
      { label: 'Закріплений коментар', value: `Підтримати ${who} напряму: ${profile}` },
    ] },
  ];

  return (
    <div className="wrap">
      <div className="cabhead">
        <div className="grow"><span className="mono">Stream Kit · для TikTok, Twitch, YouTube</span><h2>{who}</h2></div>
        <Link className="btn sm" href={`/${slug}`}>Сторінка ↗</Link>
      </div>

      <section className="card pad col" style={{ marginTop: 10 }}>
        <span className="mono">1 · Посилання на сторінку</span>
        <div className="bigurl">{host}/{slug}</div>
        <div className="row wrapx">
          <button className="btn pri" onClick={() => copy(profile, 'Посилання скопійовано')}>Копіювати посилання</button>
          <Link className="btn" href={`/${slug}`} target="_blank">Відкрити як глядач ↗</Link>
        </div>
      </section>

      <section className="card pad col" style={{ marginTop: 12 }}>
        <span className="mono">2 · Анонс стріму</span>
        {ann ? (
          <p className="sm">Анонс на сторінці: <b>{ann.title}</b> · {when} · {pf}. Тексти нижче вже містять його.</p>
        ) : (
          <p className="mu sm">Анонсу ще немає. <Link href="/cabinet?tab=stream">Створіть його в кабінеті →</Link> — тоді тексти підставлять назву й час.</p>
        )}
      </section>

      <section className="card pad col" style={{ marginTop: 12 }}>
        <span className="mono">3 · Готові тексти для платформ</span>
        {blocks.map((b) => (
          <div key={b.platform} className="col" style={{ gap: 8 }}>
            <b className="sm">{b.platform}</b>
            <div className="textlist">
              {b.items.map((it) => (
                <div className="textitem" key={it.label}>
                  <span className="tlabel">{it.label}</span>
                  <code>{it.value}</code>
                  <button className="btn sm" onClick={() => copy(it.value)}>Копіювати</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <div className="grid2" style={{ marginTop: 12 }}>
        <section className="card pad col">
          <span className="mono">4 · Оверлей для OBS / TikTok Live Studio</span>
          <label>Акцентний колір<input type="color" value={accent || '#d6c47c'} onChange={(e) => setAccent(e.target.value)} /></label>
          <label>Розмір: ×{size.toFixed(1)}<input type="range" min={0.7} max={2} step={0.1} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
          <label className="row"><input type="checkbox" checked={qr} onChange={(e) => setQr(e.target.checked)} /> QR на оверлеї (для глядачів на ПК)</label>
          <label>Текст-заклик<input maxLength={90} value={text} placeholder="Підтримай прямо зараз 👇" onChange={(e) => setText(e.target.value)} /></label>
          <button className="btn wide" onClick={() => copy(overlayUrl, 'URL оверлея скопійовано')}>Копіювати URL оверлея</button>
          <p className="mu xs">OBS: джерело «Браузер» → вставте URL. TikTok Live Studio — той самий шлях.</p>
        </section>
        <section className="card pad col">
          <span className="mono">Превʼю</span>
          <div style={{ border: '1px dashed var(--ln2)', borderRadius: 10, minHeight: 240, background: 'repeating-conic-gradient(#222 0 25%, #2e2e2e 0 50%) 50%/24px 24px' }}>
            {origin && <iframe key={overlayUrl} src={overlayUrl} style={{ width: '100%', height: 240, border: 'none' }} title="Превʼю оверлея" />}
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <img src={`/qr/${slug}`} alt="QR коротке посилання" width={120} height={120} style={{ background: '#fff', borderRadius: 8, padding: 6 }} />
          </div>
          <p className="mu xs">QR веде на сторінку. На телефоні глядачі переходять за посиланням, а QR зручний для ПК і сцени.</p>
        </section>
      </div>
    </div>
  );
}
