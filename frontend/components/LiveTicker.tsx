'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

type Tick = { name: string; label: string; callsign?: string; slug?: string; at?: string };

/** Анімована live-стрічка донатів під шапкою: хто, на що і кому. */
export default function LiveTicker() {
  const [items, setItems] = useState<Tick[]>([]);

  useEffect(() => {
    const load = () => fetch('/api/donations/recent')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && d.length && setItems(d))
      .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  if (!items.length) return (
    <div className="liveticker empty" aria-label="Стрічка донатів">
      <span className="tick-badge">LIVE</span>
      <div className="tick-track"><span className="tick-idle">Не чекай поки ворог переможе — допомагай своїм, вони тебе прикриватимуть.</span></div>
    </div>
  );
  const line = items.map((x, i) => (
    <span className="tick-item" key={i}>
      💛 <b>{x.name}</b> → {x.label}
      {x.slug && <> · <Link href={`/${x.slug}`}>{x.callsign}</Link></>}
    </span>
  ));

  return (
    <div className="liveticker" aria-label="Останні донати">
      <span className="tick-badge">LIVE</span>
      <div className="tick-track"><div className="tick-run">{line}{line}</div></div>
    </div>
  );
}
