'use client';
import type { Soldier } from '@/lib/types';
import { Img } from '../ui';

/** Сітка публікацій (як в інстаграмі): 3 в ряд, тап відкриває пост */
export default function PostGrid({ s, onOpen }: { s: Soldier; onOpen: (id: number) => void }) {
  if (!s.posts.length) return <div className="card empty mu">Публікацій ще немає</div>;
  return (
    <div className="pgrid">
      {s.posts.map((p) => {
        const m = p.media?.[0];
        return (
          <button key={p.id} className="pgrid-i" onClick={() => onOpen(p.id)} aria-label="Відкрити публікацію">
            {m
              ? (m.type === 'video' ? <span className="pgrid-txt">▶</span> : <Img className="mimg" src={m.url} alt="" />)
              : <span className="pgrid-txt">{p.body.slice(0, 90)}</span>}
            {(p.media?.length ?? 0) > 1 && <span className="pgrid-badge">▣</span>}
          </button>
        );
      })}
    </div>
  );
}
