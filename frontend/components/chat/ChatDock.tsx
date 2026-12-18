'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ini, shortWhen } from '@/lib/format';
import { openStream } from '@/lib/sse';
import { useToast } from '@/lib/toast';
import type { ChatThreadItem } from '@/lib/types';
import ChatThread from './ChatThread';

/**
 * Чат-док: месенджер на будь-якій сторінці. Один для донатера і військового.
 * Відкривається подією window 'pz:open-chat' ({slug} — тред з військовим, {} — список).
 */
export default function ChatDock() {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThreadItem[] | null>(null);
  const [active, setActive] = useState<ChatThreadItem | null>(null);
  const [opening, setOpening] = useState(false);
  const [unread, setUnread] = useState(0);
  const [pulse, setPulse] = useState(false);
  const prevUnread = useRef(0);

  // глобальний лічильник непрочитаних (SSE), пауза коли вкладка прихована
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    let stop: (() => void) | undefined;
    const start = () => { stop?.(); stop = openStream('/notify', (ev, d) => { if (ev === 'notify') setUnread(d.unread ?? 0); }); };
    const vis = () => { if (document.hidden) { stop?.(); stop = undefined; } else if (!stop) start(); };
    start();
    document.addEventListener('visibilitychange', vis);
    return () => { stop?.(); document.removeEventListener('visibilitychange', vis); };
  }, [user]);

  useEffect(() => {
    if (unread > prevUnread.current) { setPulse(true); setTimeout(() => setPulse(false), 1300); }
    prevUnread.current = unread;
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '');
    document.title = unread ? `(${unread > 99 ? '99+' : unread}) ${base}` : base;
  }, [unread]);

  const loadThreads = useCallback(() => {
    if (!user) return;
    api<ChatThreadItem[]>('/chats').then(setThreads).catch(() => setThreads((t) => t ?? []));
  }, [user]);

  useEffect(() => { if (open && !active) loadThreads(); }, [open, active, unread, loadThreads]);

  // «Написати» з профілю → відкриваємо/створюємо тред
  useEffect(() => {
    const h = async (e: Event) => {
      const d = (e as CustomEvent).detail as { slug?: string } | undefined;
      setOpen(true);
      if (!d?.slug) { setActive(null); return; }
      setOpening(true);
      try { setActive(await api<ChatThreadItem>(`/chats/open/${d.slug}`, { method: 'POST' })); }
      catch (err) { toast((err as Error).message, 'err'); setActive(null); }
      finally { setOpening(false); }
    };
    window.addEventListener('pz:open-chat', h);
    return () => window.removeEventListener('pz:open-chat', h);
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (active ? setActive(null) : setOpen(false));
    window.addEventListener('keydown', esc);
    document.body.classList.add('dock-open');
    return () => { window.removeEventListener('keydown', esc); document.body.classList.remove('dock-open'); };
  }, [open, active]);

  if (!user) return null;

  return (
    <>
      {!open && (
        <button className={`dock-fab ${pulse ? 'pulse' : ''}`} onClick={() => setOpen(true)} aria-label={`Чати${unread ? `, непрочитаних: ${unread}` : ''}`}>
          💬{unread > 0 && <span className="dock-badge">{unread > 99 ? '99+' : unread}</span>}
        </button>
      )}
      {open && (
        <div className="dock" role="dialog" aria-label="Чати">
          <div className="dock-head">
            {active && <button className="btn sm ghostbtn" onClick={() => setActive(null)} aria-label="До списку">←</button>}
            {active ? (
              <div className="grow dhead">
                <span className="dav sm">{active.peer.avatar ? <img src={active.peer.avatar} alt="" /> : ini(active.peer.name)}</span>
                <b className="ell">{active.peer.slug ? <Link href={`/${active.peer.slug}`} onClick={() => setOpen(false)}>{active.peer.name}</Link> : active.peer.name}</b>
              </div>
            ) : <b className="grow">Чати{unread ? ` · ${unread} нових` : ''}</b>}
            <button className="btn sm ghostbtn" onClick={() => setOpen(false)} aria-label="Згорнути">—</button>
          </div>
          {opening ? <div className="dock-body"><div className="spin" /></div>
            : active ? <ChatThread key={active.id} threadId={active.id} peer={active.peer} />
            : (
              <div className="dock-body">
                {threads === null && [0, 1, 2].map((i) => <div key={i} className="dock-row"><span className="sk" style={{ width: 38, height: 38, borderRadius: 99 }} /><span className="grow dcol"><span className="sk" style={{ width: '50%' }} /><span className="sk" style={{ width: '80%', height: 10 }} /></span></div>)}
                {threads?.length === 0 && <div className="cempty"><b>Поки тихо</b><span className="mu xs">Відкрийте сторінку військового і натисніть «Написати» — чат зʼявиться тут.</span></div>}
                {threads?.map((t) => (
                  <button key={t.id} className={`dock-row ${t.unread ? 'unr' : ''}`} onClick={() => setActive(t)}>
                    <span className="dav">{t.peer.avatar ? <img src={t.peer.avatar} alt="" loading="lazy" /> : ini(t.peer.name)}<i className={`pdot ${t.peer.presence}`} /></span>
                    <span className="grow dcol">
                      <span className="row sb"><b className="sm ell">{t.peer.name}</b><span className="mu xs">{shortWhen(t.at)}</span></span>
                      <span className="mu xs ell">{t.last ? `${t.last.mine ? 'Ви: ' : ''}${t.last.body}` : 'Немає повідомлень'}</span>
                    </span>
                    {t.unread > 0 && <span className="dock-badge inl">{t.unread}</span>}
                  </button>
                ))}
              </div>
            )}
        </div>
      )}
    </>
  );
}
