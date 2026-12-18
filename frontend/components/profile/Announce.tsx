'use client';
import { time } from '@/lib/format';
import type { StreamAnn } from '@/lib/types';

const PLATFORM: Record<StreamAnn['platform'], string> = { tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube', instagram: 'Instagram', other: 'платформі' };

/** Анонс стріму: оголошення на сторінці. Сам стрім — на зовнішній платформі. */
export default function Announce({ a }: { a: StreamAnn }) {
  return (
    <section className="card announce" aria-label="Анонс стріму">
      <div className="ann-top"><span className="ann-pill">АНОНС</span><span className="mono">{PLATFORM[a.platform]}</span></div>
      <h3>{a.title}</h3>
      <div className="ann-when">{time(a.at)}</div>
      {a.url && <a className="btn pri sm" href={a.url} target="_blank" rel="noopener noreferrer">Перейти на {PLATFORM[a.platform]} ↗</a>}
    </section>
  );
}
