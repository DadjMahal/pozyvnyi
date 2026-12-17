'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { SoldierCard as Card } from '@/lib/types';
import SoldierCard from './SoldierCard';

export default function DiscoverList({ initial }: { initial: Card[] }) {
  const [list, setList] = useState(initial);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!q && filter === 'all') { setList(initial); return; }
    const t = setTimeout(() => {
      api<{ data: Card[] }>(`/soldiers?q=${encodeURIComponent(q)}&filter=${filter}`).then((r) => setList(r.data)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q, filter, initial]);

  return (
    <>
      <div className="toolbar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Пошук: позивний, спеціальність, напрямок…" />
        <div className="chips">
          {[['all', 'Усі'], ['verified', 'Верифіковані'], ['urgent', 'Терміново']].map(([v, n]) => (
            <button key={v} className={`chip ${filter === v ? 'on' : ''}`} onClick={() => setFilter(v)}>{n}</button>
          ))}
        </div>
      </div>
      <div className="grid">
        {list.length ? list.map((s) => <SoldierCard key={s.slug} s={s} />) : <div className="card empty mu" style={{ gridColumn: '1/-1' }}>Нікого не знайдено</div>}
      </div>
    </>
  );
}
