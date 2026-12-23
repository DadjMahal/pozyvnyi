'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { k, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Me, TrustParts } from '@/lib/types';
import { TrustBars } from '../Trust';
import { NETS } from '@/lib/theme';

type Stats = { total: number; month: number; viaSite: number; donors: number; trust: number; trustParts: TrustParts; followers: number; alerts: { goalId: number; title: string; daysLeft: number }[] };

export default function Overview({ me, go }: { me: Me; go: (t: string) => void }) {
  const toast = useToast();
  const [st, setSt] = useState<Stats | null>(null);
  useEffect(() => { api<Stats>('/me/stats').then(setSt).catch(() => {}); }, []);
  const copyRef = () => { navigator.clipboard.writeText(me.refCode ?? '').then(() => toast('Код скопійовано ✓')); };

  return (
    <>
      <div className="card pad" style={{ marginBottom: 14 }}>
        <span className="mono">Код поручителя</span>
        <div className="row" style={{ marginTop: 6 }}>
          <b style={{ fontSize: 20, letterSpacing: 2 }}>{me.refCode ?? '—'}</b>
          <button className="btn sm" onClick={copyRef}>Копіювати</button>
          <span className="mu xs grow">Побратим вкаже його при верифікації — ви оба отримаєте +довіру. Код приймається тільки від верифікованих.</span>
        </div>
      </div>
      <div className="kpis">
        <div><span className="mono">Надійшло всього</span><b>{st ? money(st.total) : '—'}</b></div>
        <div><span className="mono">Цього місяця</span><b>{st ? money(st.month) : '—'}</b></div>
        <div><span className="mono">Через ПОЗИВНИЙ</span><b>{st ? money(st.viaSite) : '—'}</b></div>
        <div><span className="mono">Рейтинг довіри</span><b>{me.trust.score}/100</b></div>
      </div>
      {st?.alerts.map((a) => (
        <div className="alert" key={a.goalId}><span>⚠ Збір «{a.title}» закрито без звіту. Залишилось днів: {a.daysLeft}.</span><button className="btn sm" onClick={() => window.location.assign(`/${me.slug}?new=report`)}>Звіт</button></div>
      ))}
      <div className="grid2">
        <div className="card pad"><span className="mono">Складові довіри</span><TrustBars parts={me.trust.parts} /></div>
        <div className="card pad">
          <span className="mono">Швидкі дії</span>
          <button className="lnk" onClick={() => go('design')}><span>🎨</span><b>Дизайн і порядок блоків</b><span className="mu">→</span></button>
          <button className="lnk" onClick={() => go('mono')}><span>🏦</span><b>monobank · {me.monobank ? (me.monobank.driver === 'personal' ? 'автопідтвердження' : 'лише посилання') : 'не підключено'}</b><span className="mu">→</span></button>
          <button className="lnk" onClick={() => go('soc')}><span>📲</span><b>Соцмережі · {me.socialAccounts.length}/{NETS.length} · {k(st?.followers ?? 0)}</b><span className="mu">→</span></button>
          <button className="lnk" onClick={() => window.location.assign(`/${me.slug}?new=report`)}><span>🧾</span><b>Звіт про витрати</b><span className="mu">→</span></button>
          {me.refCode && <div className="note">Ваш код поручителя для побратимів: <b>{me.refCode}</b></div>}
        </div>
      </div>
    </>
  );
}
