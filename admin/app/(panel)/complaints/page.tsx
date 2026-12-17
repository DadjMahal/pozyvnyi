'use client';
import { useState } from 'react';
import { api, dt, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager, Status, Tabs } from '@/components/ui';

type C = { id: number; target_type: string; target_id: number; reason: string; body?: string; status: string; resolution?: string; created_at: string; reporter?: { name: string }; target?: { callsign?: string; title?: string; slug?: string } };
const REASON: Record<string, string> = { fraud: 'Шахрайство', no_report: 'Немає звіту', opsec: 'OPSEC', abuse: 'Образи', other: 'Інше' };

export default function Complaints() {
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const { data, reload } = useApi<Page<C>>(`/admin/complaints?status=${status}&page=${page}`);
  const resolve = async (c: C, s: 'upheld' | 'rejected') => {
    const resolution = prompt(s === 'upheld' ? 'Яке рішення ухвалено?' : 'Чому скаргу відхилено?');
    if (!resolution) return;
    await api(`/admin/complaints/${c.id}/resolve`, { method: 'POST', json: { status: s, resolution } }); reload();
  };
  return (
    <>
      <h1>Скарги</h1>
      <Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[['open', 'Відкриті'], ['upheld', 'Підтверджені'], ['rejected', 'Відхилені']]} />
      <table>
        <thead><tr><th>Коли</th><th>На що</th><th>Причина</th><th>Текст</th><th>Від</th><th>Статус</th><th /></tr></thead>
        <tbody>{data?.data.map((c) => (
          <tr key={c.id}>
            <td className="sm">{dt(c.created_at)}</td>
            <td className="sm">{c.target_type}: <b>{c.target?.callsign ?? c.target?.title ?? `#${c.target_id}`}</b></td>
            <td>{REASON[c.reason] ?? c.reason}</td>
            <td className="sm">{c.body}{c.resolution && <div className="mu">Рішення: {c.resolution}</div>}</td>
            <td className="sm">{c.reporter?.name}</td>
            <td><Status v={c.status} /></td>
            <td>{c.status === 'open' && <div className="row"><button className="btn bad" onClick={() => resolve(c, 'upheld')}>Підтвердити</button><button className="btn" onClick={() => resolve(c, 'rejected')}>Відхилити</button></div>}</td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
