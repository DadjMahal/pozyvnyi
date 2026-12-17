'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { money, time } from '@/lib/format';

type Row = { id: number; amount: number; occurredAt: string; comment?: string | null; from?: string | null; matchMethod: string; intent: { code: string; label: string; donorName?: string | null; message?: string | null } | null; goal?: { title: string } | null };
const METHOD: Record<string, [string, string]> = {
  code: ['ok', 'КОД'], amount_tag: ['ok', 'КОПІЙКИ'], amount_window: ['', 'ЗА СУМОЮ'], manual: ['ok', 'ВРУЧНУ'], ambiguous: ['warn', 'НЕОДНОЗНАЧНО'], none: ['', 'НАПРЯМУ'],
};

export default function DonationsTable() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => { api<{ data: Row[] }>('/me/donations').then((r) => setRows(r.data)).catch(() => setRows([])); }, []);
  if (!rows) return <div className="spin" />;
  return (
    <div className="card pad" style={{ overflowX: 'auto' }}>
      <table className="tbl">
        <thead><tr><th>Коли</th><th>Сума</th><th>Через сайт</th><th>На що</th><th>Від / повідомлення</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const [cls, label] = METHOD[r.matchMethod] ?? ['', r.matchMethod];
            return (
              <tr key={r.id}>
                <td className="mono">{time(r.occurredAt)}</td>
                <td><b>{money(r.amount, true)}</b></td>
                <td><span className={`tag ${cls}`}>{label}</span>{r.intent && <div className="mono">{r.intent.code}</div>}</td>
                <td>{r.intent?.label ?? r.goal?.title ?? '—'}</td>
                <td className="sm">{r.intent?.donorName ?? r.from ?? 'Анонім'}{r.intent?.message && <div className="mu">«{r.intent.message}»</div>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <p className="mu c">Надходжень ще немає</p>}
      <p className="mu xs" style={{ marginTop: 10 }}>«НАПРЯМУ» — донати, зроблені в банку не через ПОЗИВНИЙ (наприклад, за посиланням з Instagram).</p>
    </div>
  );
}
