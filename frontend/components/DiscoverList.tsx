'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { SoldierCard as Card } from '@/lib/types';
import { CardsSkeleton } from './Skeleton';
import SoldierCard from './SoldierCard';

const FILTERS: [string, string][] = [['all', 'Усі'], ['verified', 'Верифіковані'], ['urgent', 'Терміново']];
type Page = { data: Card[]; meta: { last: number } };

export default function DiscoverList({ initial, pages }: { initial: Card[]; pages: number }) {
  const [list, setList] = useState(initial);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(pages);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const seq = useRef(0);
  const first = useRef(true);
  const url = (p: number) => `/soldiers?q=${encodeURIComponent(q)}&filter=${filter}&page=${p}`;

  // зміна пошуку/фільтра: скидаємо на першу сторінку; відповіді застарілих запитів ігноруємо
  useEffect(() => {
    if (first.current) { first.current = false; return; } // перший рендер уже має SSR-дані
    const n = ++seq.current;
    setBusy(true); setErr('');
    const t = setTimeout(() => {
      api<Page>(url(1))
        .then((r) => { if (n === seq.current) { setList(r.data); setPage(1); setLast(r.meta.last); } })
        .catch(() => { if (n === seq.current) setErr('Не вдалося оновити список. Спробуйте ще раз.'); })
        .finally(() => { if (n === seq.current) setBusy(false); });
    }, q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filter]);

  async function more() {
    const next = page + 1;
    setBusy(true); setErr('');
    try {
      const r = await api<Page>(url(next));
      setList((l) => [...l, ...r.data]); setPage(next); setLast(r.meta.last);
    } catch { setErr('Не вдалося завантажити ще. Спробуйте знову.'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="toolbar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Пошук: позивний, спеціальність, напрямок…" aria-label="Пошук військових" />
        <div className="chips" role="group" aria-label="Фільтр">
          {FILTERS.map(([v, n]) => (
            <button key={v} className={`chip ${filter === v ? 'on' : ''}`} aria-pressed={filter === v} onClick={() => setFilter(v)}>{n}</button>
          ))}
        </div>
      </div>
      {busy && list.length === 0 ? <CardsSkeleton n={6} /> : (
        <div className="grid" aria-busy={busy} style={{ opacity: busy ? 0.6 : 1, transition: 'opacity .2s' }}>
          {list.length ? list.map((s) => <SoldierCard key={s.slug} s={s} />) : (
            <div className="card notfound" style={{ gridColumn: '1/-1' }}>
              <b>Нажаль, ми не знайшли{q ? ` «${q}»` : ' нікого'}.</b>
              <p className="mu sm">Але ви можете допомогти:</p>
              <ul className="helplist">
                <li>поширте посилання на ПОЗИВНИЙ тим, хто знає цього військового;</li>
                <li>перевірте написання позивного, ролі чи підрозділу;</li>
                <li>напишіть нам через «Зворотний звʼязок» — перевіримо і додамо після верифікації.</li>
              </ul>
              <div className="row wrapx" style={{ gap: 8 }}>
                <button className="btn sm" onClick={() => { setQ(''); setFilter('all'); }}>Скинути фільтри</button>
                <button className="btn sm" onClick={() => setFilter('verified')}>Тільки верифіковані</button>
              </div>
            </div>
          )}
        </div>
      )}
      {err && <div className="err" role="alert" style={{ marginTop: 12 }}>{err}</div>}
      {page < last && (
        <div className="tac-c" style={{ marginTop: 16 }}>
          <button className={`btn ${busy ? 'busy' : ''}`} disabled={busy} onClick={more}>Показати ще</button>
        </div>
      )}
    </>
  );
}
