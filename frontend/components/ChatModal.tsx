'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ChatMsg, Soldier } from '@/lib/types';
import Modal from './Modal';

/**
 * Чат на сторінці профілю.
 * Realtime: SSE-потік /api/chats/{slug}/stream (нові повідомлення + драфт співрозмовника).
 * Фішка проєкту: адресат бачить текст ДО відправки — «подумай, чи варто писати».
 */
export default function ChatModal({ soldier, onClose }: { soldier: Soldier; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [peerDraft, setPeerDraft] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);
  const own = user?.soldier?.slug === soldier.slug;

  const load = useCallback(() => {
    if (!user || own) return;
    api<ChatMsg[]>(`/chats/${soldier.slug}/messages`).then((m) => {
      setMsgs(m);
      lastId.current = m.length ? m[m.length - 1].id : 0;
    }).catch(() => {});
  }, [user, own, soldier.slug]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs, peerDraft]);

  // --- SSE через fetch (EventSource не вміє Authorization-заголовків) ---
  useEffect(() => {
    if (!user || own) return;
    const ctl = new AbortController();
    let stopped = false;

    const connect = async () => {
      while (!stopped) {
        try {
          const res = await fetch(`/api/chats/${soldier.slug}/stream?after=${lastId.current}`, {
            headers: { Authorization: `Bearer ${getToken()}`, Accept: 'text/event-stream' },
            signal: ctl.signal,
          });
          if (!res.ok || !res.body) throw new Error('stream failed');
          setLive(true);
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = '';
          outer: while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const parts = buf.split('\n\n');
            buf = parts.pop() ?? '';
            for (const part of parts) {
              const ev = (/^event: (.+)$/m.exec(part)?.[1] ?? '').trim();
              const data = (/^data: (.+)$/m.exec(part)?.[1] ?? '').trim();
              if (!data) continue;
              const payload = JSON.parse(data);
              if (ev === 'msg') {
                setMsgs((x) => (x.some((m) => m.id === payload.id) ? x : [...x, payload]));
                lastId.current = Math.max(lastId.current, payload.id);
              } else if (ev === 'draft') {
                setPeerDraft(payload.text && payload.text.length ? payload.text : null);
              } else if (ev === 'reconnect') break outer;
            }
          }
        } catch { /* мережа — перепідключення */ }
        if (stopped) break;
        setLive(false);
        await new Promise((r) => setTimeout(r, 2000));
      }
    };
    connect();
    return () => { stopped = true; ctl.abort(); };
  }, [user, own, soldier.slug]);

  // --- пінг «я печу» з драфтом (не частіше ніж раз на 1.5с) ---
  const lastPing = useRef(0);
  useEffect(() => {
    if (!user || own || !text.trim()) return;
    const now = Date.now();
    if (now - lastPing.current < 1500) return;
    lastPing.current = now;
    fetch(`/api/chats/${soldier.slug}/typing`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
      body: JSON.stringify({ draft: text }),
    }).catch(() => {});
  }, [text, user, own, soldier.slug]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    const bad = opsecCheck(body);
    if (bad) { toast(`🛡 OPSEC: схоже на ${bad} — не надіслано`); return; }
    try {
      const m = await api<ChatMsg>(`/chats/${soldier.slug}/messages`, { method: 'POST', json: { body } });
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      lastId.current = Math.max(lastId.current, m.id);
      setText('');
      fetch(`/api/chats/${soldier.slug}/typing`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ draft: '' }),
      }).catch(() => {});
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <Modal title={`Чат · ${soldier.callsign}`} onClose={onClose}>
      {!user ? (
        <p className="mu">Щоб написати — <a href="/join">увійдіть</a>. Анонімних чатів немає.</p>
      ) : own ? (
        <p className="mu">Це ваша сторінка — чат ведеться з вашої сторінки з донатерами.</p>
      ) : (
        <>
          <div className="mu xs" style={{ marginBottom: 8 }}>
            {live ? '🟢 онлайн' : '⚪ зʼєднання…'} · правило проєкту: співрозмовник бачить ваш текст ще до відправки
          </div>
          <div ref={box} className="chatbox" style={{ maxHeight: 320, overflowY: 'auto' }}>
            {msgs.length === 0 && <p className="mu sm">Почніть розмову — привітайтеся 🫡</p>}
            {msgs.map((m) => (
              <div key={m.id} className={m.mine ? 'cmsg mine' : 'cmsg'}>
                <div className="cbub">{m.body}</div>
                <span className="mu xs">{new Date(m.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            ))}
            {peerDraft !== null && (
              <div className="cmsg"><div className="cbub draft">
                <span className="mu xs">✍️ пише зараз (ще не відправлено):</span><br />{peerDraft}
              </div></div>
            )}
          </div>
          <div className="inl" style={{ marginTop: 10 }}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder="Повідомлення… (адресат бачить набір наживо)"
              maxLength={2000}
            />
            <button className="btn pri" onClick={send}>➤</button>
          </div>
        </>
      )}
    </Modal>
  );
}
