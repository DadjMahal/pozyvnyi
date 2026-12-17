'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { useToast } from '@/lib/toast';

type DonorData = {
  stats: { total: number; count: number; soldiers: number; lastAt?: string | null };
  items: { amount: number; label: string; name: string; callsign?: string; slug?: string; at?: string | null }[];
};

/** Кабінет донатера: статистика допомоги + історія. Військові-донатери теж це бачать. */
export default function DonorHome() {
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<DonorData | null>(null);
  const load = useCallback(() => { api<DonorData>('/me/donor').then(setD).catch((e) => toast((e as Error).message)); }, []);
  useEffect(() => { load(); }, [load]);

  if (!d) return <div className="wrap"><div className="spin" /></div>;
  return (
    <div className="wrap">
      <div className="cabhead">
        <div className="av">{(user?.name ?? 'Д')[0]?.toUpperCase()}</div>
        <div className="grow"><span className="mono">Кабінет донатера</span><h2>{user?.name}</h2></div>
        <button className="btn sm" onClick={() => window.dispatchEvent(new CustomEvent('pz:open-chat', { detail: {} }))}>💬 Чати</button>
      </div>

      <div className="kpis">
        <div className="card pad tac"><b style={{ fontSize: 22 }}>{money(d.stats.total)}</b><div className="mu sm">усього допоміг</div></div>
        <div className="card pad tac"><b style={{ fontSize: 22 }}>{d.stats.count}</b><div className="mu sm">донатів</div></div>
        <div className="card pad tac"><b style={{ fontSize: 22 }}>{d.stats.soldiers}</b><div className="mu sm">військових підтримав</div></div>
      </div>

      <h3>Історія донатів</h3>
      {d.items.length === 0 ? (
        <div className="card empty mu">Ще немає донатів. <Link href="/">Обери військового</Link> — кожна гривня зі звітом.</div>
      ) : (
        <table className="tbl">
          <thead><tr><th>Коли</th><th>На що</th><th>Кому</th><th>Сума</th></tr></thead>
          <tbody>
            {d.items.map((x, i) => (
              <tr key={i}>
                <td className="mu xs">{x.at ? new Date(x.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                <td>{x.label}</td>
                <td>{x.slug ? <Link href={`/${x.slug}`}>{x.callsign}</Link> : x.callsign}</td>
                <td><b>{money(x.amount)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mu xs">Військові теж можуть донатити один одному — ця статистика спільна для всіх акаунтів.</p>
    </div>
  );
}
