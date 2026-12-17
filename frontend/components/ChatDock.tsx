'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ChatMsg } from '@/lib/types';

type Thread = { id: number; soldier?: { slug: string; callsign: string } | null; user?: string | null; last?: string | null; at?: string | null; unread?: number };
type Notify = { unread: number; last?: { body: string; at: string } | null };

/**
 * Чат-док: месенджер як майже окремий застосунок.
 * Кнопка-лаунчер з лічильником непрочитаних на будь-якій сторінці,
 * висувна панель зі списком тредів і сповіщеннями (SSE /api/notify).
 */
export default function ChatDock() {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'list' | 'thread'>('list');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<{ slug?: string; id?: number; title: string } | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState('');
  const [pulse, setPulse] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);
  const soldier = user?.role === 'soldier';

  // --- глобальні нотифікації ---
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    const ctl = new AbortController();
    let stopped = false;
    const connect = async () => {
      while (!stopped) {
        try {
          const res = await fetch('/api/notify', { headers: { Authorization: `Bearer ${getToken()}`, Accept: 'text/event-stream' }, signal: ctl.signal });
          if (!res.ok || !res.body) throw new Error('stream');
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = '';
          outer: while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const parts = buf.split('\n\n'); buf = parts.pop() ?? '';
            for (const part of parts) {
              if (!/^event: notify/m.test(part)) continue;
              const data = (/^data: (.+)$/m.exec(part)?.[1] ?? '').trim();
              if (!data) continue;
              const n: Notify = JSON.parse(data);
              setUnread((prev) => {
                if (n.unread > prev) { setPulse(true); setTimeout(() => setPulse(false), 1200); }
                return n.unread;
              });
            }
          }
        } catch { /* перепідключення */ }
        if (stopped) break;
        await new Promise((r) => setTimeout(r, 2500));
      }
    };
    connect();
    return () => { stopped = true; ctl.abort(); };
  }, [user]);

  // --- список тредів ---
  const loadThreads = useCallback(() => {
    if (!user) return;
    const req = soldier ? api<Thread[]>('/me/threads') : api<Thread[]>('/chats');
    req.then(setThreads).catch(() => {});
  }, [user, soldier]);

  useEffect(() => { loadThreads(); }, [loadThreads, open, unread]);

  // --- відкриття з профілю («Написати») ---
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail as { slug: string; callsign: string };
      setOpen(true); setView('thread');
      setActive({ slug: d.slug, title: d.callsign });
    };
    window.addEventListener('pz:open-chat', h);
    return () => window.removeEventListener('pz:open-chat', h);
  }, []);

  // --- повідомлення активного треду ---
  useEffect(() => {
    if (!user || !active) return;
    setMsgs([]); setDraft(null); lastId.current = 0;
    if (active.slug) {
      // донатер: SSE
      api<ChatMsg[]>(`/chats/${active.slug}/messages`).then((m) => { setMsgs(m); lastId.current = m.length ? m[m.length - 1].id : 0; }).catch(() => {});
      const ctl = new AbortController();
      let stopped = false;
      const connect = async () => {
        while (!stopped && active.slug) {
          try {
            const res = await fetch(`/api/chats/${active.slug}/stream?after=${lastId.current}`, { headers: { Authorization: `Bearer ${getToken()}`, Accept: 'text/event-stream' }, signal: ctl.signal });
            if (!res.ok || !res.body) throw new Error('stream');
            const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
            outer: while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              const parts = buf.split('\n\n'); buf = parts.pop() ?? '';
              for (const part of parts) {
                const ev = (/^event: (.+)$/m.exec(part)?.[1] ?? '').trim();
                const data = (/^data: (.+)$/m.exec(part)?.[1] ?? '').trim();
                if (!data) continue;
                const p = JSON.parse(data);
                if (ev === 'msg') { setMsgs((x) => (x.some((m) => m.id === p.id) ? x : [...x, p])); lastId.current = Math.max(lastId.current, p.id); }
                else if (ev === 'draft') setDraft(p.text || null);
                else if (ev === 'reconnect') break outer;
              }
            }
          } catch { /* retry */ }
          if (stopped) break;
          await new Promise((r) => setTimeout(r, 2000));
        }
      };
      connect();
      return () => { stopped = true; ctl.abort(); };
    }
    if (active.id) {
      // військовий: полінг
      const load = () => api<ChatMsg[]>(`/threads/${active.id}/messages`).then(setMsgs).catch(() => {});
      load();
      const t = setInterval(load, 4000);
      return () => clearInterval(t);
    }
  }, [user, active]);

  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs, draft]);

  const lastPing = useRef(0);
  useEffect(() => {
    if (!user || !active?.slug || !text.trim()) return;
    const now = Date.now();
    if (now - lastPing.current < 1500) return;
    lastPing.current = now;
    fetch(`/api/chats/${active.slug}/typing`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ draft: text }) }).catch(() => {});
  }, [text, user, active]);

  async function send() {
    if (!active) return;
    const body = text.trim();
    if (!body) return;
    const bad = opsecCheck(body);
    if (bad) { toast(`🛡 OPSEC: схоже на ${bad} — не надіслано`); return; }
    try {
      const url = active.slug ? `/chats/${active.slug}/messages` : `/threads/${active.id}/messages`;
      const m = await api<ChatMsg>(url, { method: 'POST', json: { body } });
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      lastId.current = Math.max(lastId.current, m.id);
      setText('');
      if (active.slug) fetch(`/api/chats/${active.slug}/typing`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ draft: '' }) }).catch(() => {});
      loadThreads();
    } catch (e) { toast((e as Error).message); }
  }

  if (!user) return null;
  const totalUnread = unread || threads.reduce((a, t) => a + (t.unread ?? 0), 0);

  return (
    <>
      {!open && (
        <button className={`dock-fab ${pulse ? 'pulse' : ''}`} onClick={() => { setOpen(true); setView('list'); }} title="Чати і сповіщення">
          💬{totalUnread > 0 && <span className="dock-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>}
        </button>
      )}
      {open && (
        <div className="dock">
          <div className="dock-head">
            {view === 'thread' && <button className="btn sm" onClick={() => { setView('list'); setActive(null); }}>←</button>}
            <b className="grow">{view === 'list' ? 'Чати та сповіщення' : active?.title}</b>
            <button className="btn sm" onClick={() => setOpen(false)} title="Згорнути">—</button>
          </div>
          {view === 'list' ? (
            <div className="dock-body">
              {threads.length === 0 && <div className="mu sm" style={{ padding: 14 }}>Ще немає листування. Напишіть військовому зі сторінки профілю — і чат зʼявиться тут.</div>}
              {threads.map((t) => (
                <button key={t.id} className="dock-row" onClick={() => {
                  setView('thread');
                  setActive(t.soldier ? { slug: t.soldier.slug, id: t.id, title: t.soldier.callsign } : { id: t.id, title: t.user ?? 'Донатер' });
                }}>
                  <span className="dav">{(t.soldier?.callsign ?? t.user ?? '?')[0]?.toUpperCase()}</span>
                  <span className="grow dcol">
                    <b className="sm">{t.soldier?.callsign ?? t.user ?? 'Донатер'}</b>
                    <span className="mu xs">{t.last ?? '…'}</span>
                  </span>
                  {(t.unread ?? 0) > 0 && <span className="dock-badge sm2">{t.unread}</span>}
                </button>
              ))}
            </div>
          ) : (
            <div className="dock-body thread">
              <div ref={box} className="chatbox" style={{ maxHeight: 'none', flex: 1 }}>
                {msgs.length === 0 && <p className="mu sm">Почніть розмову 🫡</p>}
                {msgs.map((m) => (
                  <div key={m.id} className={m.mine ? 'cmsg mine' : 'cmsg'}>
                    <div className="cbub">{m.body}</div>
                    <span className="mu xs">{new Date(m.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
                {draft !== null && (
                  <div className="cmsg"><div className="cbub draft"><span className="mu xs">✍️ пише зараз (ще не відправлено):</span><br />{draft}</div></div>
                )}
              </div>
              <div className="inl" style={{ marginTop: 8 }}>
                <input value={text} maxLength={2000} placeholder="Повідомлення… (адресат бачить набір наживо)"
                  onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
                <button className="btn pri" onClick={send}>➤</button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
