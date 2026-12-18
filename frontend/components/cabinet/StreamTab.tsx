'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { time } from '@/lib/format';
import { useAction } from '@/lib/toast';
import type { Me, StreamAnn } from '@/lib/types';

const PLATFORMS: [StreamAnn['platform'], string][] = [['tiktok', 'TikTok'], ['twitch', 'Twitch'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['other', 'Інша платформа']];
const local = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const isHttps = (u: string) => /^https:\/\/\S+$/.test(u);

/** Анонс стріму: оголошення на вашій сторінці (дата, платформа, посилання). Сам стрім — на платформі. */
export default function StreamTab({ me, reload }: { me: Me; reload: () => Promise<void> }) {
  const cur = me.stream ?? null;
  const [title, setTitle] = useState(cur?.title ?? '');
  const [at, setAt] = useState(cur ? local(cur.at) : local(new Date(Date.now() + 3600e3).toISOString()));
  const [platform, setPlatform] = useState<StreamAnn['platform']>(cur?.platform ?? 'tiktok');
  const [url, setUrl] = useState(cur?.url ?? '');
  const { busy, run } = useAction();
  const urlOk = !url || isHttps(url);
  const ok = title.trim().length >= 3 && !!at && urlOk;

  const save = () => run('stream', async () => {
    await api('/me/stream', { method: 'PUT', json: { title: title.trim(), at: new Date(at).toISOString(), platform, url: url.trim() || null } });
    await reload();
  }, 'Анонс збережено ✓');

  const remove = () => {
    if (!window.confirm('Прибрати анонс зі сторінки?')) return;
    return run('stream', async () => { await api('/me/stream', { method: 'DELETE' }); setTitle(''); setUrl(''); await reload(); }, 'Анонс прибрано');
  };

  return (
    <div className="grid2">
      <div className="card pad col">
        <span className="mono">Анонс стріму</span>
        <p className="mu sm">Це оголошення на вашій сторінці: коли, де і посилання. Сам стрім ведеться на TikTok, Twitch або YouTube.</p>
        <label>Назва
          <input value={title} maxLength={120} placeholder="Наприклад: Нічна зміна · питання з фронту" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="inl">
          <label style={{ flex: 1 }}>Дата і час
            <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
          </label>
          <label style={{ flex: 1 }}>Платформа
            <select value={platform} onChange={(e) => setPlatform(e.target.value as StreamAnn['platform'])}>
              {PLATFORMS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </label>
        </div>
        <label>Посилання на трансляцію <span className="mu">(необовʼязково, https)</span>
          <input value={url} maxLength={512} placeholder="https://www.tiktok.com/@…" onChange={(e) => setUrl(e.target.value)} />
        </label>
        {!urlOk && <div className="err">Посилання має починатися з https://</div>}
        <div className="row wrapx">
          <button className={`btn pri ${busy ? 'busy' : ''}`} disabled={!ok || !!busy} onClick={save}>{cur ? 'Оновити анонс' : 'Опублікувати анонс'}</button>
          {cur && <button className="btn danger" disabled={!!busy} onClick={remove}>Прибрати</button>}
        </div>
      </div>

      <div className="card pad col">
        <span className="mono">Зараз на сторінці</span>
        {cur ? (
          <>
            <b>{cur.title}</b>
            <span className="mu sm">{time(cur.at)} · {PLATFORMS.find(([v]) => v === cur.platform)?.[1]}</span>
          </>
        ) : <p className="mu sm">Анонсу немає. Створіть його зліва — глядачі побачать його на вашій сторінці.</p>}
        <Link className="btn wide" href={`/streamkit/${me.slug}`}>Stream Kit: тексти для платформ і оверлей →</Link>
      </div>
    </div>
  );
}
