'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ChatMsg, Soldier } from '@/lib/types';
import Modal from './Modal';

export default function ChatModal({ soldier, onClose }: { soldier: Soldier; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const own = user?.soldier?.slug === soldier.slug;

  const load = useCallback(() => {
    if (!user || own) return;
    api<ChatMsg[]>(`/chats/${soldier.slug}/messages`).then(setMsgs).catch(() => {});
  }, [user, own, soldier.slug]);

  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    const bad = opsecCheck(body);
    if (bad) { toast(`🛡 OPSEC: схоже на ${bad} — не надіслано`); return; }
    try {
      const m = await api<ChatMsg>(`/chats/${soldier.slug}/messages`, { method: 'POST', json: { body } });
      setMsgs((x) => [...x, m]); setText('');
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <Modal title={`Чат · ${soldier.callsign}`} onClose={onClose}>
      {!user ? (
        <div className="empty"><p className="mu">Увійдіть, щоб написати військовому</p><Link className="btn pri" href="/join">Увійти</Link></div>
      ) : own ? (
        <div className="empty"><p className="mu">Це ваша сторінка. Повідомлення донатерів — у кабінеті.</p><Link className="btn" href="/cabinet?tab=msg">Відкрити чати</Link></div>
      ) : (
        <div className="card chat">
          <div className="msgs" ref={box}>
            {msgs.length === 0 && <p className="mu sm c">Напишіть першим — {soldier.callsign} відповість, щойно буде на зв&apos;язку.</p>}
            {msgs.map((m) => <div key={m.id} className={`msg ${m.mine ? 'me' : ''}`}><span>{m.body}</span><i>{new Date(m.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</i></div>)}
          </div>
          <div className="cin">
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Повідомлення…" maxLength={2000} />
            <button className="btn pri" onClick={send}>→</button>
          </div>
          <div className="mono">🛡 OPSEC-фільтр: координати й назви позицій блокуються</div>
        </div>
      )}
    </Modal>
  );
}
