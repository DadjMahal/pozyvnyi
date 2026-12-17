import { tcol } from '@/lib/format';
import { TP } from '@/lib/theme';
import type { TrustParts } from '@/lib/types';

export function TrustRing({ v, size = 64 }: { v: number; size?: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ flex: 'none' }}>
      <circle cx="32" cy="32" r={r} fill="none" style={{ stroke: 'var(--ln2)' }} strokeWidth="5" />
      <circle cx="32" cy="32" r={r} fill="none" style={{ stroke: tcol(v) }} strokeWidth="5" strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="38" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="17" fontWeight="800" style={{ fill: 'var(--tx)' }}>{v}</text>
    </svg>
  );
}

export function TrustBars({ parts }: { parts: TrustParts }) {
  return (
    <>
      {TP.map(([key, n, max, h]) => (
        <div className="tb" key={key}>
          <div className="row sb sm"><span>{n}</span><span className="mono">{parts?.[key] ?? 0}/{max}</span></div>
          <div className="bar"><i style={{ width: `${((parts?.[key] ?? 0) / max) * 100}%` }} /></div>
          <div className="mu xs">{h}</div>
        </div>
      ))}
    </>
  );
}

export const VBadge = ({ status }: { status: string }) =>
  status === 'verified' ? <span className="vb">✓ ВЕРИФІКОВАНО</span>
  : status === 'pending' ? <span className="vb pend">◷ НА ПЕРЕВІРЦІ</span>
  : status === 'rejected' ? <span className="vb pend">✕ ВЕРИФІКАЦІЮ ВІДХИЛЕНО</span>
  : <span className="vb pend" title="Верифікація добровільна: підтверджений профіль отримує знак ✓ і вищу довіру">○ НЕ ВЕРИФІКОВАНИЙ</span>;
