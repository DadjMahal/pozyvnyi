import Link from 'next/link';
import DiscoverList from '@/components/DiscoverList';
import { serverApi } from '@/lib/server';
import { money } from '@/lib/format';
import type { SoldierCard } from '@/lib/types';

export default async function HomePage() {
  const [list, stats] = await Promise.all([
    serverApi<{ data: SoldierCard[]; meta: { last: number } }>('/soldiers', 30),
    serverApi<{ banner?: string; tracked: number; reports: number; reportRate: number; soldiers: number }>('/stats', 600),
  ]);
  return (
    <div className="wrap">
      {stats?.banner ? <div className="alert" style={{ marginTop: 8 }}><span>{stats.banner}</span></div> : null}
      <section className="hero tac" style={{ marginTop: 8 }}>
        <span className="mono">[ Донат напряму · 0% комісії платформи ]</span>
        <h1 style={{ marginTop: 14 }}>Підтримай тих,<br />хто тримає <em>лінію</em>.</h1>
        <p>Верифіковані військові. Їхній контент із TikTok, Instagram і X — в одному місці. Гроші йдуть напряму в банку monobank військового, кожна гривня — зі звітом.</p>
        <div className="row wrapx"><Link className="btn pri" href="#list">Обрати військового</Link><Link className="btn" href="/join">Я військовий →</Link></div>
        <div className="stats">
          <div><span className="mono">Відстежено донатів</span><b>{stats ? money(stats.tracked) : '—'}</b></div>
          <div><span className="mono">Звітів</span><b>{stats?.reports ?? '—'}</b></div>
          <div><span className="mono">Закрито зі звітом</span><b>{stats ? `${stats.reportRate}%` : '—'}</b></div>
        </div>
      </section>
      <div id="list"><DiscoverList initial={list?.data ?? []} pages={list?.meta.last ?? 1} /></div>
    </div>
  );
}
