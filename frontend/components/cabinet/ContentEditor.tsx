'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { money, pct } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import EmojiPicker from '../EmojiPicker';

export default function ContentEditor({ me, reload }: { me: Me; reload: () => Promise<void> }) {
  const toast = useToast();
  const [bio, setBio] = useState(me.bio ?? '');
  const [prof, setProf] = useState({ callsign: me.callsign ?? '', role_title: me.roleTitle ?? '', unit: me.unit ?? '' });
  const { refresh } = useAuth();
  const [link, setLink] = useState({ emoji: '', title: '', url: '' });
  const [fun, setFun] = useState({ emoji: '', title: '', price: '', jar_id: '' });
  const [goal, setGoal] = useState({ title: '', description: '', target: '', urgent: false, jar_id: '' });

  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); await reload(); if (ok) toast(ok); } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className={`grid2${busy ? ' busyzone' : ''}`}>
      <div className="card pad"><span className="mono">Про себе</span>
        <label>Позивний<input value={prof.callsign} maxLength={40} onChange={(e) => setProf({ ...prof, callsign: e.target.value })} /></label>
        <label>Професія / спеціальність<input value={prof.role_title} maxLength={80} placeholder="напр. сапер, медик, зв'язківець" onChange={(e) => setProf({ ...prof, role_title: e.target.value })} /></label>
        <label>Напрямок (публічно)<input value={prof.unit} maxLength={80} placeholder="напр. Запорізький напрямок" onChange={(e) => setProf({ ...prof, unit: e.target.value })} /></label>
        <button className="btn" onClick={() => run(async () => { await api('/me/soldier', { method: 'PATCH', json: { callsign: prof.callsign, role_title: prof.role_title, unit_public: prof.unit } }); await refresh(); }, 'Збережено')}>Зберегти дані</button>
        <label style={{ marginTop: 10 }}>Про себе
          <textarea rows={4} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <button className="btn pri" onClick={() => run(() => api('/me/soldier', { method: 'PATCH', json: { bio } }), 'Збережено')}>Зберегти опис</button>
      </div>
      <div className="card pad"><span className="mono">Посилання</span>
        {me.links.map((l) => <div className="srow" key={l.id}><span className="sm">{l.emoji} {l.title} <span className="mu xs">{l.url}</span></span><button className="x" onClick={() => run(() => api(`/me/links/${l.id}`, { method: 'DELETE' }))}>✕</button></div>)}
        <div className="inl">
          <EmojiPicker value={link.emoji} placeholder="🔗" onChange={(v) => setLink({ ...link, emoji: v })} />
          <input placeholder="Назва" value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} />
          <input placeholder="https://" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
          <button className="btn" onClick={() => run(async () => { await api('/me/links', { method: 'POST', json: link }); setLink({ emoji: '', title: '', url: '' }); })}>+</button>
        </div>
      </div>
      <div className="card pad"><span className="mono">Смаколики</span>
        {me.fun.map((f) => <div className="srow" key={f.id}><span>{f.emoji} {f.title} <span className="mu">{money(f.price)}</span></span><button className="x" onClick={() => run(() => api(`/me/fun-items/${f.id}`, { method: 'DELETE' }))}>✕</button></div>)}
        <div className="inl">
          <EmojiPicker value={fun.emoji} placeholder="🍔" onChange={(v) => setFun({ ...fun, emoji: v })} />
          <input placeholder="Назва" value={fun.title} onChange={(e) => setFun({ ...fun, title: e.target.value })} />
          <input className="w100" type="number" placeholder="₴" value={fun.price} onChange={(e) => setFun({ ...fun, price: e.target.value })} />
        </div>
        <div className="inl">
          <select value={fun.jar_id} onChange={(e) => setFun({ ...fun, jar_id: e.target.value })} title="Куди зараховувати донати за цей смаколик">
            <option value="">Загальна банка смаколиків</option>
            {(me.jars ?? []).map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <button className="btn" onClick={() => run(async () => { await api('/me/fun-items', { method: 'POST', json: { ...fun, emoji: fun.emoji || '🎁', price: Number(fun.price), jar_id: fun.jar_id ? Number(fun.jar_id) : null } }); setFun({ emoji: '', title: '', price: '', jar_id: '' }); })}>+</button>
        </div>
      </div>
      <div className="card pad"><span className="mono">Збори</span>
        {me.goals.map((g) => (
          <div className="srow" key={g.id}>
            <div className="grow"><b className="sm">{g.title}</b> {g.closed ? <span className="tag ok">ЗАКРИТО</span> : g.urgent ? <span className="tag warn">ТЕРМІНОВО</span> : null}
              <div className={`bar ${g.closed ? 'ok' : ''}`}><i style={{ width: `${pct(g)}%` }} /></div><span className="mono">{money(g.raised)} / {money(g.target)}</span></div>
            {!g.closed && <button className="btn sm" onClick={() => run(() => api(`/me/goals/${g.id}/close`, { method: 'POST' }), 'Збір закрито. Звіт — протягом 14 днів')}>Закрити</button>}
          </div>
        ))}
        <div className="col">
          <input placeholder="Назва збору" value={goal.title} onChange={(e) => setGoal({ ...goal, title: e.target.value })} />
          <input placeholder="Короткий опис" value={goal.description} onChange={(e) => setGoal({ ...goal, description: e.target.value })} />
          <div className="inl">
            <input type="number" placeholder="Сума ₴" value={goal.target} onChange={(e) => setGoal({ ...goal, target: e.target.value })} />
            <select value={goal.jar_id} onChange={(e) => setGoal({ ...goal, jar_id: e.target.value })}>
              <option value="">Основна банка</option>
              {(me.jars ?? []).map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
            <label className="tog"><input type="checkbox" checked={goal.urgent} onChange={(e) => setGoal({ ...goal, urgent: e.target.checked })} /> Терміново</label>
          </div>
          <button className="btn pri" onClick={() => run(async () => {
            await api('/me/goals', { method: 'POST', json: { ...goal, target: Number(goal.target), jar_id: goal.jar_id ? Number(goal.jar_id) : null } });
            setGoal({ title: '', description: '', target: '', urgent: false, jar_id: '' });
          }, 'Збір створено')}>Додати збір</button>
          <p className="mu xs">Порада: окрема банка monobank під кожен великий збір дає точний прогрес — усі надходження в неї зараховуються в збір автоматично.</p>
        </div>
      </div>
    </div>
  );
}
