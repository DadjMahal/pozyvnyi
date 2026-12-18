'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL, api, authHeader } from './api';
import { openStream } from './sse';
import type { ChatMsg, Presence } from './types';

/** Стан живої чернетки співрозмовника */
export type DraftState = 'idle' | 'typing' | 'erasing' | 'paused' | 'cleared';
export interface PeerDraft { text: string; state: DraftState; added: string; erased: string; key: number }
const EMPTY: PeerDraft = { text: '', state: 'idle', added: '', erased: '', key: 0 };

const PAUSE_MS = 2800;   // без змін довше — «пауза»
const SENT_GRACE = 2200; // чернетка зникла разом з новим повідомленням — це «відправив», а не «стер»
const DRAFT_THROTTLE = 200;
const DRAFT_KEEPALIVE = 4000;

/**
 * Один хук чату для обох ролей: історія, SSE (msg/draft/presence/seen),
 * оптимістична відправка з повтором, жива власна чернетка (адресат бачить набір і стирання).
 */
export function useChat(threadId: number | null) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [seen, setSeen] = useState(0);
  const [presence, setPresence] = useState<Presence>('offline');
  const [draft, setDraftState] = useState<PeerDraft>(EMPTY);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [err, setErr] = useState('');

  const lastId = useRef(0);
  const draftRef = useRef<PeerDraft>(EMPTY);
  const lastPeerMsgAt = useRef(0);
  const pauseT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clearT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setDraft = (d: PeerDraft) => { draftRef.current = d; setDraftState(d); };

  // --- чернетка співрозмовника: обчислюємо, що додано і що стерто ---
  const applyDraft = useCallback((text: string) => {
    const prev = draftRef.current;
    clearTimeout(pauseT.current);
    if (!text) {
      if (!prev.text || prev.state === 'cleared') return;
      if (Date.now() - lastPeerMsgAt.current < SENT_GRACE) { setDraft(EMPTY); return; }
      setDraft({ text: prev.text, state: 'cleared', added: '', erased: prev.text, key: prev.key + 1 });
      clearTimeout(clearT.current);
      clearT.current = setTimeout(() => { if (draftRef.current.state === 'cleared') setDraft(EMPTY); }, 2600);
      return;
    }
    clearTimeout(clearT.current);
    const base = prev.state === 'cleared' ? '' : prev.text;
    let i = 0;
    while (i < base.length && i < text.length && base[i] === text[i]) i++;
    const added = text.slice(i), erased = base.slice(i);
    setDraft({ text, state: erased.length > added.length ? 'erasing' : 'typing', added, erased, key: prev.key + 1 });
    pauseT.current = setTimeout(() => {
      const d = draftRef.current;
      if (d.text && d.state !== 'cleared') setDraft({ ...d, state: 'paused', added: '', erased: '' });
    }, PAUSE_MS);
  }, []);

  // --- завантаження + потік ---
  useEffect(() => {
    if (!threadId) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    setMsgs([]); setSeen(0); setDraft(EMPTY); setLoading(true); setErr(''); lastId.current = 0;

    const onEvent = (ev: string, d: any) => {
      if (ev === 'msg') {
        lastId.current = Math.max(lastId.current, d.id);
        setMsgs((x) => {
          if (x.some((m) => m.id === d.id)) return x;
          // моє повідомлення прийшло потоком раніше за відповідь POST — прибираємо оптимістичний дубль
          const pend = d.mine ? x.findIndex((m) => m.pending && m.body === d.body) : -1;
          const base = pend >= 0 ? x.filter((_, i) => i !== pend) : x;
          return [...base, d];
        });
        if (!d.mine) { lastPeerMsgAt.current = Date.now(); clearTimeout(pauseT.current); setDraft(EMPTY); }
      } else if (ev === 'seen') setSeen(d.id);
      else if (ev === 'presence') setPresence(d.state);
      else if (ev === 'draft') applyDraft(String(d.text ?? ''));
    };

    api<{ messages: ChatMsg[]; seen: number; hasMore: boolean }>(`/chats/${threadId}/messages`)
      .then((r) => {
        if (cancelled) return;
        setMsgs(r.messages); setSeen(r.seen); setHasMore(r.hasMore);
        lastId.current = r.messages.length ? r.messages[r.messages.length - 1].id : 0;
      })
      .catch((e) => !cancelled && setErr((e as Error).message))
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        stop = openStream(() => `/chats/${threadId}/stream?after=${lastId.current}`, onEvent, setLive);
      });

    return () => { cancelled = true; stop?.(); clearTimeout(pauseT.current); clearTimeout(clearT.current); };
  }, [threadId, applyDraft]);

  // --- моя жива чернетка ---
  const sent = useRef({ text: '', at: 0 });
  const sendT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keepT = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const postDraft = useCallback((text: string, keepalive = false) => {
    if (!threadId) return;
    sent.current = { text, at: Date.now() };
    fetch(`${API_URL}/api/chats/${threadId}/draft`, {
      method: 'POST', keepalive,
      headers: { ...authHeader(), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text }),
    }).catch(() => {});
  }, [threadId]);

  const pushDraft = useCallback((text: string) => {
    clearTimeout(sendT.current);
    clearInterval(keepT.current);
    if (text !== sent.current.text) {
      const wait = Math.max(0, DRAFT_THROTTLE - (Date.now() - sent.current.at));
      if (wait === 0) postDraft(text); else sendT.current = setTimeout(() => postDraft(text), wait);
    }
    if (text.trim()) keepT.current = setInterval(() => postDraft(sent.current.text), DRAFT_KEEPALIVE);
  }, [postDraft]);

  // закрили чат з недописаним текстом — прибираємо чернетку в адресата одразу
  useEffect(() => () => {
    clearTimeout(sendT.current); clearInterval(keepT.current);
    if (sent.current.text) postDraft('', true);
    sent.current = { text: '', at: 0 };
  }, [threadId, postDraft]);

  // --- відправка ---
  const deliver = useCallback(async (body: string, clientId: string) => {
    try {
      const m = await api<ChatMsg>(`/chats/${threadId}/messages`, { method: 'POST', json: { body, client_id: clientId } });
      lastId.current = Math.max(lastId.current, m.id);
      setMsgs((x) => (x.some((y) => y.id === m.id)
        ? x.filter((y) => y.clientId !== clientId)
        : x.map((y) => (y.clientId === clientId ? { ...m, clientId: undefined } : y))));
      return true;
    } catch (e) {
      setMsgs((x) => x.map((y) => (y.clientId === clientId ? { ...y, pending: false, failed: true, error: (e as Error).message } : y)));
      return false;
    }
  }, [threadId]);

  const send = useCallback(async (text: string) => {
    const body = text.trim();
    if (!body || !threadId) return false;
    clearTimeout(sendT.current); clearInterval(keepT.current);
    sent.current = { text: '', at: Date.now() }; // сервер сам зітре чернетку при відправці
    const clientId = `c${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    setMsgs((x) => [...x, { id: -Date.now(), mine: true, body, createdAt: new Date().toISOString(), pending: true, clientId }]);
    return deliver(body, clientId);
  }, [threadId, deliver]);

  const retry = useCallback((clientId: string) => {
    let body = '';
    setMsgs((x) => x.map((y) => { if (y.clientId === clientId) { body = y.body; return { ...y, pending: true, failed: false }; } return y; }));
    setTimeout(() => body && deliver(body, clientId), 0);
  }, [deliver]);

  const discard = useCallback((clientId: string) => setMsgs((x) => x.filter((y) => y.clientId !== clientId)), []);

  const loadMore = useCallback(async () => {
    const first = msgs.find((m) => m.id > 0);
    if (!threadId || !first || !hasMore) return;
    const r = await api<{ messages: ChatMsg[]; hasMore: boolean }>(`/chats/${threadId}/messages?before=${first.id}`);
    setMsgs((x) => [...r.messages.filter((m) => !x.some((y) => y.id === m.id)), ...x]);
    setHasMore(r.hasMore);
  }, [threadId, msgs, hasMore]);

  return { msgs, seen, presence, draft, live, loading, hasMore, err, send, retry, discard, loadMore, pushDraft };
}
