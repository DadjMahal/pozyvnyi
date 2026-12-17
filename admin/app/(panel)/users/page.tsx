'use client';
import { useState } from 'react';
import { api, dt, type Page } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Pager } from '@/components/ui';

type U = { id: number; name: string; email?: string; phone?: string; role: string; is_blocked: boolean; created_at: string };

export default function Users() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, reload, error } = useApi<Page<U>>(`/admin/users?q=${encodeURIComponent(q)}&page=${page}`);
  const [msg, setMsg] = useState('');
  const patch = async (u: U, json: Partial<U>) => { try { await api(`/admin/users/${u.id}`, { method: 'PATCH', json }); reload(); } catch (e) { setMsg((e as Error).message); } };
  return (
    <>
      <h1>Користувачі</h1>
      {error && <div className="err">{error}</div>}
      {msg && <div className="card sm">{msg}</div>}
      <div className="row" style={{ marginBottom: 10 }}><input placeholder="Ім'я, e-mail або телефон" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      <table>
        <thead><tr><th>Ім&apos;я</th><th>Контакт</th><th>Роль</th><th>Створено</th><th /></tr></thead>
        <tbody>{data?.data.map((u) => (
          <tr key={u.id}>
            <td>{u.name} {u.is_blocked && <span className="tag bad">blocked</span>}</td>
            <td className="sm">{u.email ?? u.phone}</td>
            <td><select value={u.role} onChange={(e) => patch(u, { role: e.target.value })}>{['donor', 'soldier', 'moderator', 'admin'].map((r) => <option key={r}>{r}</option>)}</select></td>
            <td className="sm">{dt(u.created_at)}</td>
            <td><button className={`btn ${u.is_blocked ? '' : 'bad'}`} onClick={() => patch(u, { is_blocked: !u.is_blocked })}>{u.is_blocked ? 'Розблокувати' : 'Заблокувати'}</button></td>
          </tr>
        ))}</tbody>
      </table>
      <Pager page={data} onPage={setPage} />
    </>
  );
}
