'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ChatMsg } from '@/lib/types';

type Thread = { id: number; user?: string | null; last?: string | null; at?: string | null };

/** Чати військового з донатерами — прямо на сторінці профілю. */
export default function OwnerChats() {
  const toast = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api<Thread[]>('/me/threads').then(setThreads).catch(() => {});
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  const open = async (id: number) => {
    setOpenId(id);
    try { setMsgs(await api<ChatMsg[]>(`/threads/${id}/messages`)); } catch (e) { toast((e as Error).message); }
  };

  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs, openId]);

  // polling відкритого треду
  useEffect(() => {
    if (!openId) return;
    const t = setInterval(() => api<ChatMsg[]>(`/threads/${openId}/messages`).then(setMsgs).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [openId]);

  async function reply() {
    if (!openId) return;
    const body = text.trim();
    if (!body) return;
    const bad = opsecCheck(body);
    if (bad) { toast(`🛡 OPSEC: схоже на ${bad} — не надіслано`); return; }
    try {
      const m = await api<ChatMsg>(`/threads/${openId}/messages`, { method: 'POST', json: { body } });
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      setText(''); load();
    } catch (e) { toast((e as Error).message); }
  }

  if (!threads.length) return <div className="card empty mu sm">Ще немає листування — донатери напишуть, і зʼявиться тут.</div>;

  return (
    <div>
      {openId === null ? (
        <div className="srow-list">
          {threads.map((t) => (
            <button key={t.id} className="srow tac" style={{ textAlign: 'left', width: '100%' }} onClick={() => open(t.id)}>
              <div className="grow"><b className="sm">{t.user ?? 'Донатер'}</b>
                <div className="mu xs">{t.last ?? '…'} {t.at && `· ${new Date(t.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}</div>
              </div>
              <span className="btn sm">Відкрити</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <button className="btn sm" onClick={() => { setOpenId(null); setMsgs([]); }}>← до списку чатів</button>
          <div ref={box} className="chatbox" style={{ maxHeight: 300, overflowY: 'auto', margin: '10px 0' }}>
            {msgs.map((m) => (
              <div key={m.id} className={m.mine ? 'cmsg mine' : 'cmsg'}>
                <div className="cbub">{m.body}</div>
                <span className="mu xs">{new Date(m.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            ))}
          </div>
          <div className="inl">
            <input value={text} maxLength={2000} placeholder="Відповідь…"
              onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && reply()} />
            <button className="btn pri" onClick={reply}>➤</button>
          </div>
        </>
      )}
    </div>
  );
}
