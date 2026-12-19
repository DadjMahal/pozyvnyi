import Link from 'next/link';
import { Img } from './ui';
import { k, pct, ini, tcol } from '@/lib/format';
import { accentOf, onOf, SOC } from '@/lib/theme';
import type { SoldierCard as Card } from '@/lib/types';
import { VBadge } from './Trust';

export default function SoldierCard({ s }: { s: Card }) {
  const tot = s.followers.ig + s.followers.tt + s.followers.x + (s.followers.fb ?? 0);
  const d = { theme: s.theme, accent: s.accent };
  return (
    <Link className="card sc" href={`/${s.slug}`}>
      <div className="row">
        <div className="av" style={{ background: accentOf(d), color: onOf(d) }}>{s.avatarUrl ? <Img src={s.avatarUrl} alt={s.callsign} loading="lazy" /> : ini(s.callsign)}</div>
        <div className="grow">
          <div className="cs">{s.callsign} <VBadge status={s.status} /></div>
          <div className="mu sm">{[s.roleTitle, s.front].filter(Boolean).join(' · ')}</div>
        </div>
        <span className="tp"><i style={{ background: tcol(s.trust) }} />{s.trust}</span>
      </div>
      {s.goal ? (
        <div>
          <div className="row sb sm"><span>{s.goal.title} {s.goal.urgent && <span className="tag warn">ТЕРМІНОВО</span>}</span><span className="mono">{pct(s.goal)}%</span></div>
          <div className={`bar ${s.goal.urgent ? 'urg' : ''}`}><i style={{ width: `${pct(s.goal)}%` }} /></div>
        </div>
      ) : <div className="mu sm">Активних зборів немає</div>}
      <div className="row sb">
        <span className="mono">Аудиторія {k(tot)} · Звітів {s.reportsCount}</span>
        <span className="row" style={{ gap: 4 }}>{s.networks.map((n) => <span key={n} className={`sbadge mini ${n}`}>{SOC[n].i}</span>)}</span>
      </div>
    </Link>
  );
}
