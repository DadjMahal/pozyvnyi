'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, sse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { ChatThread } from '@/lib/types';
import Thread from './chat/Thread';
import { RowsSkeleton } from './Skeleton';

/**
 * Чат-док: месенджер на будь-якій сторінці. Кнопка з лічильником непрочитаних (SSE /notify),
 * список тредів і сам тред — однаково для донатера і військового.
 */
export default function ChatDock() {
  const { user } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThread[] | null>(null);
  const [active, setActive] = useState<ChatThread | null>(null);
  const [opening, setOpening] = useState(false);
  const [unread, setUnread] = useState(0);
  const [pulse, setPulse] = useState(false);
  const seen = useRef(0);
  const uid = user?.id;

  // --- лічильник непрочитаних ---
  useEffect(() => {
    if (!uid) { setUnread(0); setThreads(null); setActive(null); setOpen(false); return; }
    const ctl = new AbortController();
    sse(() => '/notify', (ev, d) => {
      if (ev !== 'notify') return;
      if (d.unread > seen.current) { setPulse(true); setTimeout(() => setPulse(false), 1300); }
      seen.current = d.unread; setUnread(d.unread);
    }, ctl.signal);
    return () => ctl.abort();
  }, [uid]);

  const loadThreads = useCallback(() => { api<ChatThread[]>('/threads').then(setThreads).catch(() => setThreads((t) => t ?? [])); }, []);
  // список потрібен лише коли док відкрито на списку; оновлюємо при зміні лічильника
  useEffect(() => { if (uid && open && !active) loadThreads(); }, [uid, open, active, unread, loadThreads]);

  // --- «Написати» з профілю / «Чати» з кабінету ---
  useEffect(() => {
    const h = async (e: Event) => {
      const slug = (e as CustomEvent<{ slug?: string }>).detail?.slug;
      if (!uid) { toast('Увійдіть, щоб написати — анонімних чатів немає'); router.push('/join'); return; }
      setOpen(true);
      if (!slug) { setActive(null); return; }
      setOpening(true);
      try { setActive(await api<ChatThread>(`/chats/${slug}`, { method: 'POST' })); }
      catch (err) { toast((err as Error).message); } finally { setOpening(false); }
    };
    window.addEventListener('pz:open-chat', h);
    return () => window.removeEventListener('pz:open-chat', h);
  }, [uid, toast, router]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);

  if (!user) return null;

  if (!open) return (
    <button className={`dock-fab ${pulse ? 'pulse' : ''}`} onClick={() => setOpen(true)} title="Чати" aria-label={`Чати${unread ? `, непрочитаних: ${unread}` : ''}`}>
      💬{unread > 0 && <span className="dock-badge">{unread > 99 ? '99+' : unread}</span>}
    </button>
  );

  return (
    <div className="dock" role="dialog" aria-label="Чати">
      <div className="dock-head">
        {active && <button className="btn sm" onClick={() => setActive(null)} aria-label="До списку чатів">←</button>}
        {active ? (
          <>
            <span className="dav">{active.avatarUrl ? <img src={active.avatarUrl} alt="" /> : active.title[0]?.toUpperCase()}</span>
            <b className="grow ell">{active.slug ? <a href={`/${active.slug}`}>{active.title}</a> : active.title}</b>
          </>
        ) : <b className="grow">Чати</b>}
        <button className="btn sm" onClick={() => setOpen(false)} title="Згорнути (Esc)" aria-label="Згорнути">✕</button>
      </div>
      {active ? <Thread key={active.id} id={active.id} /> : (
        <div className="dock-body">
          {opening || threads === null ? <RowsSkeleton n={4} h={52} /> : threads.length === 0 ? (
            <div className="empty mu sm">
              <span style={{ fontSize: 34 }}>💬</span>
              {user.role === 'soldier' ? 'Ще немає листування — донатери напишуть, і розмови зʼявляться тут.' : 'Ще немає листування. Натисніть «Написати» на сторінці військового — і чат зʼявиться тут.'}
            </div>
          ) : threads.map((t) => (
            <button key={t.id} className={`dock-row ${t.unread ? 'unread' : ''}`} onClick={() => setActive(t)}>
              <span className="dav">{t.avatarUrl ? <img src={t.avatarUrl} alt="" loading="lazy" /> : t.title[0]?.toUpperCase()}</span>
              <span className="grow dcol">
                <b className="sm ell">{t.title}</b>
                <span className="mu xs ell">{t.last ? `${t.lastMine ? 'Ви: ' : ''}${t.last}` : 'Немає повідомлень'}</span>
              </span>
              {t.unread > 0 && <span className="dock-badge">{t.unread}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
