'use client';
import Link from 'next/link';
import { money } from '@/lib/api';
import { useApi } from '@/lib/hooks';

type Dash = {
  soldiers: Record<string, number>; pendingVerifications: number; donations7d: { count: number; sum: number };
  intents7d: number; conversion7d: number; unmatched: number; openComplaints: number; brokenConnections: number;
  series: { day: string; matched: number; organic: number }[];
};

export default function Dashboard() {
  const { data: d, error } = useApi<Dash>('/admin/dashboard');
  if (error) return <div className="err">{error}</div>;
  if (!d) return null;
  const max = Math.max(1, ...d.series.map((s) => s.matched + s.organic));
  return (
    <>
      <h1>Дашборд</h1>
      <div className="kpis">
        <div className="card kpi"><span className="mono">Донатів за 7 днів</span><b>{money(d.donations7d.sum)}</b><span className="mu sm">{d.donations7d.count} надходжень</span></div>
        <div className="card kpi"><span className="mono">Конверсія намір → оплата</span><b>{d.conversion7d}%</b><span className="mu sm">{d.intents7d} намірів</span></div>
        <div className="card kpi"><span className="mono">Верифікованих</span><b>{d.soldiers.verified ?? 0}</b><span className="mu sm">на перевірці: {d.soldiers.pending ?? 0}</span></div>
        <Link href="/verifications" className="card kpi"><span className="mono">Заявки на верифікацію</span><b>{d.pendingVerifications}</b></Link>
        <Link href="/donations?match=ambiguous" className="card kpi"><span className="mono">Неоднозначні донати</span><b>{d.unmatched}</b></Link>
        <Link href="/complaints" className="card kpi"><span className="mono">Відкриті скарги</span><b>{d.openComplaints}</b></Link>
        <Link href="/monobank" className="card kpi"><span className="mono">Проблемні підключення</span><b>{d.brokenConnections}</b></Link>
      </div>
      <div className="card">
        <div className="row"><span className="mono grow">Надходження за 14 днів</span><span className="sm"><span className="tag ok">через сайт</span> <span className="tag">напряму</span></span></div>
        <div className="chart">
          {d.series.map((s) => (
            <div className="col" key={s.day} title={`${s.day}: ${money(s.matched)} / ${money(s.organic)}`}>
              <span>{s.day.slice(8)}</span>
              <i style={{ height: `${(s.matched / max) * 130}px` }} />
              <i className="o" style={{ height: `${(s.organic / max) * 130}px` }} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
