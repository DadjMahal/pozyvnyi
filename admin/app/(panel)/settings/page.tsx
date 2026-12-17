'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';

type S = { kopeck_tagging: boolean; intent_ttl_minutes: number; banner: string; registration_open: boolean; site_title: string; site_desc: string; site_og: string };

export default function Settings() {
  const { data, error } = useApi<S>('/admin/settings');
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (data) setS(data); }, [data]);
  if (error) return <div className="err">{error}</div>;
  if (!s) return null;
  const save = async () => { try { setS(await api<S>('/admin/settings', { method: 'PUT', json: s })); setMsg('Збережено'); } catch (e) { setMsg((e as Error).message); } };
  return (
    <>
      <h1>Налаштування</h1>
      <div className="card" style={{ maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="row"><input type="checkbox" checked={s.kopeck_tagging} onChange={(e) => setS({ ...s, kopeck_tagging: e.target.checked })} /> «Кодові копійки» (₴150 → ₴150.37) для розпізнавання донатів без коментаря</label>
        <label>Час життя наміру донату, хв<br /><input type="number" min={10} max={240} value={s.intent_ttl_minutes} onChange={(e) => setS({ ...s, intent_ttl_minutes: Number(e.target.value) })} /></label>
        <label className="row"><input type="checkbox" checked={s.registration_open} onChange={(e) => setS({ ...s, registration_open: e.target.checked })} /> Реєстрація відкрита</label>
        <label>Банер на сайті<br /><textarea rows={2} style={{ width: '100%' }} value={s.banner} onChange={(e) => setS({ ...s, banner: e.target.value })} /></label>
        <hr />
        <span className="mono">Метатеги і шеринг</span>
        <label>Заголовок сайту (title, OG)<br /><input style={{ width: '100%' }} value={s.site_title ?? ''} onChange={(e) => setS({ ...s, site_title: e.target.value })} /></label>
        <label>Опис сайту (description)<br /><textarea rows={2} style={{ width: '100%' }} value={s.site_desc ?? ''} onChange={(e) => setS({ ...s, site_desc: e.target.value })} /></label>
        <label>OG-зображення за замовчуванням (URL 1200×630, порожнє = автокартка)<br /><input style={{ width: '100%' }} value={s.site_og ?? ''} placeholder="https://…/og.jpg" onChange={(e) => setS({ ...s, site_og: e.target.value })} /></label>
        <button className="btn pri" onClick={save}>Зберегти</button>
        {msg && <div className="sm">{msg}</div>}
      </div>
    </>
  );
}
