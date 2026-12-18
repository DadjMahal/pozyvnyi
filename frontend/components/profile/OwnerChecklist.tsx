'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Soldier } from '@/lib/types';

/** Чек-лист заповнення сторінки для власника: показує, що зробити далі, і зникає, коли все готово */
export default function OwnerChecklist({ s, onPost, welcome }: { s: Soldier; onPost: () => void; welcome: boolean }) {
  const key = `pz:ck:${s.slug}`;
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(!welcome && localStorage.getItem(key) === '1'); }, [key, welcome]);

  const items: { done: boolean; t: string; href?: string; act?: () => void }[] = [
    { done: !!s.avatarUrl, t: 'Фото профілю', href: '/cabinet?tab=design' },
    { done: !!s.bio && !!s.roleTitle, t: 'Про себе і спеціальність', href: '/cabinet?tab=content' },
    { done: s.donate.enabled, t: 'Банка monobank — щоб приймати донати', href: '/cabinet?tab=mono' },
    { done: s.goals.length > 0 || s.fun.length > 0, t: 'Перший збір або смаколик', href: '/cabinet?tab=content' },
    { done: Object.values(s.followers).some((v) => v > 0) || s.social.length > 0, t: 'Соцмережі — контент підтягнеться сам', href: '/cabinet?tab=soc' },
    { done: s.posts.length > 0, t: 'Перший пост', act: onPost },
    { done: s.status === 'verified' || s.status === 'pending', t: 'Верифікація (селфі) — знак ✓ і більше довіри', href: '/verify' },
  ];
  const done = items.filter((i) => i.done).length;
  if (hidden || done === items.length) return null;

  return (
    <section className="card pad ck">
      <div className="row sb">
        <b>{welcome ? 'Вітаємо! Сторінка вже працює 🫡' : 'Доведіть сторінку до ладу'}</b>
        <button className="x" aria-label="Сховати" onClick={() => { localStorage.setItem(key, '1'); setHidden(true); }}>✕</button>
      </div>
      <div className="bar ok"><i style={{ width: `${(done / items.length) * 100}%` }} /></div>
      <span className="mono">{done} з {items.length} · чим повніша сторінка — тим більше довіри</span>
      <ul className="cklist">
        {items.map((i) => (
          <li key={i.t} className={i.done ? 'done' : ''}>
            <span className="ckb">{i.done ? '✓' : ''}</span>
            {i.done ? <span>{i.t}</span> : i.href ? <Link href={i.href}>{i.t} →</Link> : <button className="lnkbtn" onClick={i.act}>{i.t} →</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
