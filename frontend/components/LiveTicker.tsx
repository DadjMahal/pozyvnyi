'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/api';

type Tick = { id?: number; name: string; label: string; callsign?: string; slug?: string; at?: string };

/** Анімована live-стрічка донатів під шапкою. Не опитує сервер, коли вкладка прихована. */
export default function LiveTicker() {
  const [items, setItems] = useState<Tick[]>([]);

  useEffect(() => {
    let t: ReturnType<typeof setInterval> | undefined;
    const load = () => fetch(`${API_URL}/api/donations/recent`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && d.length && setItems(d))
      .catch(() => {});
    const start = () => { load(); clearInterval(t); t = setInterval(load, 20000); };
    const vis = () => (document.hidden ? clearInterval(t) : start());
    start();
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);

  if (!items.length) return (
    <div className="liveticker empty" aria-label="Стрічка донатів">
      <span className="tick-badge">LIVE</span>
      <div className="tick-track"><span className="tick-idle">Не чекай, поки ворог переможе — допомагай своїм, вони тебе прикриватимуть.</span></div>
    </div>
  );
  const line = (dup: boolean) => items.map((x, i) => (
    <span className="tick-item" key={`${dup ? 'd' : ''}${x.id ?? i}`} aria-hidden={dup}>
      💛 <b>{x.name}</b> → {x.label}
      {x.slug && <> · <Link href={`/${x.slug}`} tabIndex={dup ? -1 : 0}>{x.callsign}</Link></>}
    </span>
  ));
  return (
    <div className="liveticker" aria-label="Останні донати">
      <span className="tick-badge">LIVE</span>
      <div className="tick-track"><div className="tick-run" style={{ animationDuration: `${Math.max(24, items.length * 4)}s` }}>{line(false)}{line(true)}</div></div>
    </div>
  );
}
