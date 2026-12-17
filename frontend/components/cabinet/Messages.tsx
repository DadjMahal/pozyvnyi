'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { time } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ChatMsg } from '@/lib/types';

type Thread = { id: number; user: string; last?: string | null; at?: string | null };

export default function Messages() {
  const toast = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { api<Thread[]>('/me/threads').then((t) => { setThreads(t); if (t[0]) setActive(t[0].id); }).catch(() => {}); }, []);
  const load = useCallback(() => { if (active) api<ChatMsg[]>(`/me/threads/${active}/messages`).then(setMsgs).catch(() => {}); }, [active]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs]);

  async function send() {
    if (!active || !text.trim()) return;
    try { const m = await api<ChatMsg>(`/me/threads/${active}/messages`, { method: 'POST', json: { body: text } }); setMsgs((x) => [...x, m]); setText(''); }
    catch (e) { toast((e as Error).message); }
  }

  if (!threads.length) return <div className="card empty mu">Повідомлень від донатерів поки немає</div>;
  return (
    <div className="threads">
      <div className="card">{threads.map((t) => <button key={t.id} className={`th ${t.id === active ? 'on' : ''}`} onClick={() => setActive(t.id)}><b className="sm">{t.user}</b><div className="mu xs">{t.last?.slice(0, 42)}</div><div className="mono">{time(t.at)}</div></button>)}</div>
      <div className="card chat">
        <div className="msgs" ref={box}>{msgs.map((m) => <div key={m.id} className={`msg ${m.mine ? 'me' : ''}`}><span>{m.body}</span><i>{time(m.createdAt)}</i></div>)}</div>
        <div className="cin"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Відповідь…" /><button className="btn pri" onClick={send}>→</button></div>
      </div>
    </div>
  );
}
