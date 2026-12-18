'use client';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, sse } from '@/lib/api';
import { day, hm, opsecCheck } from '@/lib/format';
import type { ChatMsg, PeerDraft } from '@/lib/types';
import { RowsSkeleton } from '../Skeleton';

const IDLE: PeerDraft = { text: '', state: 'idle' };
const DRAFT_LABEL: Record<Exclude<PeerDraft['state'], 'idle'>, string> = { typing: 'пише', erasing: 'стирає', paused: 'замислився над текстом', erased: 'написав(ла) і стер(ла) повідомлення' };
type Page = { messages: ChatMsg[]; more: boolean; peerReadId: number };

/**
 * Один тред чату — однаковий для донатера і військового.
 * Фішка проєкту: співрозмовник бачить текст ще ДО відправки — як його набирають, стирають і що з нього прибрали.
 */
export default function Thread({ id }: { id: number }) {
  const [msgs, setMsgs] = useState<ChatMsg[] | null>(null);
  const [more, setMore] = useState(false);
  const [older, setOlder] = useState(false);
  const [readId, setReadId] = useState(0);
  const [draft, setDraft] = useState<PeerDraft>(IDLE);
  const [gone, setGone] = useState('');           // щойно стертий хвіст — тане на очах
  const [live, setLive] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [fresh, setFresh] = useState(0);          // нові повідомлення, поки читаємо історію вище
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const lastId = useRef(0);
  const peer = useRef<PeerDraft>(IDLE);
  const atBottom = useRef(true);
  const keepTop = useRef<number | null>(null);

  // справжні повідомлення — за id; ще не доставлені (тимчасовий відʼємний id) — у кінці, за часом створення
  const merge = useCallback((list: ChatMsg[]) => {
    lastId.current = Math.max(lastId.current, ...list.map((m) => m.id));
    setMsgs((cur) => {
      const map = new Map((cur ?? []).map((m) => [m.id, m]));
      list.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => (a.id > 0 && b.id > 0 ? a.id - b.id : a.id < 0 && b.id < 0 ? b.id - a.id : a.id < 0 ? 1 : -1));
    });
  }, []);

  // --- історія + живий потік ---
  useEffect(() => {
    const ctl = new AbortController();
    setMsgs(null); setDraft(IDLE); setGone(''); setLive(null); setReadId(0); peer.current = IDLE; lastId.current = 0; atBottom.current = true;
    api<Page>(`/threads/${id}/messages`, { signal: ctl.signal })
      .then((p) => { merge(p.messages); setMore(p.more); setReadId(p.peerReadId); })
      .catch(() => { if (!ctl.signal.aborted) setMsgs((m) => m ?? []); })
      .finally(() => {
        if (ctl.signal.aborted) return;
        sse(() => `/threads/${id}/stream?after=${lastId.current}`, (ev, d) => {
          if (ev === 'msg') { merge([d]); if (!d.mine && !atBottom.current) setFresh((n) => n + 1); }
          else if (ev === 'read') setReadId(d.id);
          else if (ev === 'draft') {
            // стерте показуємо закресленим хвостом, який тане
            const prev = peer.current.text;
            setGone(d.state === 'erasing' && prev.startsWith(d.text) ? prev.slice(d.text.length).slice(-60) : '');
            peer.current = d; setDraft(d);
          }
        }, ctl.signal, setLive);
      });
    return () => ctl.abort();
  }, [id, merge]);

  // --- скрол: тримаємось низу, якщо користувач не читає історію ---
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (keepTop.current !== null) { el.scrollTop = el.scrollHeight - keepTop.current; keepTop.current = null; }
    else if (atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs, draft]);
  const onScroll = () => {
    const el = box.current!;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (atBottom.current && fresh) setFresh(0);
  };
  const toBottom = () => { atBottom.current = true; setFresh(0); box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); };

  async function loadOlder() {
    const first = msgs?.find((m) => m.id > 0);
    if (!first || older) return;
    setOlder(true);
    try {
      const p = await api<Page>(`/threads/${id}/messages?before=${first.id}`);
      keepTop.current = box.current ? box.current.scrollHeight - box.current.scrollTop : null;
      merge(p.messages); setMore(p.more);
    } catch { /* кнопка лишається — можна повторити */ } finally { setOlder(false); }
  }

  // --- мій драфт наживо: typing / erasing / paused / erased, не частіше ніж раз на 400 мс ---
  const sent = useRef({ text: '', at: 0 });
  const timers = useRef<{ push?: ReturnType<typeof setTimeout>; pause?: ReturnType<typeof setTimeout>; keep?: ReturnType<typeof setInterval> }>({});
  const push = useCallback((t: string, state: PeerDraft['state']) => {
    sent.current = { text: t, at: Date.now() };
    api(`/threads/${id}/typing`, { method: 'POST', json: { draft: t.slice(-300), state }, keepalive: true }).catch(() => {});
  }, [id]);
  const stopTimers = () => { clearTimeout(timers.current.push); clearTimeout(timers.current.pause); clearInterval(timers.current.keep); };
  function report(next: string) {
    const prev = sent.current.text;
    const state = next === '' ? 'erased' : next.length < prev.length ? 'erasing' : 'typing';
    stopTimers();
    if (next === '' && prev === '') return;
    timers.current.push = setTimeout(() => push(next, state), Math.max(0, 400 - (Date.now() - sent.current.at)));
    if (next) {
      // замовк, але текст лишився — співрозмовник і далі його бачить («замислився»)
      timers.current.pause = setTimeout(() => {
        push(next, 'paused');
        timers.current.keep = setInterval(() => push(next, 'paused'), 6000);
      }, 2500);
    }
  }
  // вийшли з треду з недописаним текстом — прибираємо драфт у співрозмовника
  useEffect(() => () => { stopTimers(); if (sent.current.text) push('', 'typing'); sent.current = { text: '', at: 0 }; }, [id, push]);

  const bad = text ? opsecCheck(text) : null;

  async function send(body = text.trim(), retryId?: number) {
    if (!body || (bad && !retryId)) return;
    const tmp = retryId ?? -Date.now();
    const mine: ChatMsg = { id: tmp, mine: true, body, createdAt: new Date().toISOString(), state: 'sending' };
    atBottom.current = true;
    merge([mine]);
    if (!retryId) { setText(''); stopTimers(); sent.current = { text: '', at: Date.now() }; input.current?.focus(); }
    try {
      const m = await api<ChatMsg>(`/threads/${id}/messages`, { method: 'POST', json: { body } });
      setMsgs((cur) => (cur ?? []).filter((x) => x.id !== tmp));
      merge([m]);
    } catch (e) {
      setMsgs((cur) => (cur ?? []).map((x) => (x.id === tmp ? { ...x, state: 'failed', error: (e as Error).message } : x)));
    }
  }

  // автовисота поля вводу
  useLayoutEffect(() => { const el = input.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(120, el.scrollHeight)}px`; } }, [text]);

  let prevDay = '';
  return (
    <div className="thr">
      <div className={`thr-state ${live === false ? 'off' : live ? 'on' : ''}`} role="status">
        <i />{live === false ? 'немає звʼязку — перепідключаємось…' : live ? 'наживо · співрозмовник бачить ваш текст ще до відправки' : 'зʼєднуємось…'}
      </div>
      <div className="thr-box" ref={box} onScroll={onScroll}>
        {msgs === null ? <RowsSkeleton n={5} h={36} /> : (
          <>
            {more && <button className="btn sm thr-older" disabled={older} onClick={loadOlder}>{older ? 'Завантажуємо…' : '↑ Раніші повідомлення'}</button>}
            {msgs.length === 0 && draft.state === 'idle' && <p className="mu sm c" style={{ margin: 'auto' }}>Почніть розмову — привітайтеся 🫡</p>}
            {msgs.map((m) => {
              const d = day(m.createdAt);
              const sep = d !== prevDay;
              prevDay = d;
              return (
                <Fragment key={m.id}>
                  {sep && <div className="thr-day"><span>{d}</span></div>}
                  <div className={`cmsg ${m.mine ? 'mine' : ''} ${m.state ?? ''}`}>
                    <div className="cbub">{m.body}</div>
                    <span className="cmeta">
                      {m.state === 'failed'
                        ? <button className="cretry" onClick={() => send(m.body, m.id)} title={m.error}>не надіслано · повторити ↻</button>
                        : <>{hm(m.createdAt)}{m.mine && <b className={m.id > 0 && m.id <= readId ? 'read' : ''} title={m.state === 'sending' ? 'надсилається' : m.id <= readId ? 'прочитано' : 'доставлено'}>{m.state === 'sending' ? '◷' : m.id <= readId ? '✓✓' : '✓'}</b>}</>}
                    </span>
                  </div>
                </Fragment>
              );
            })}
            {draft.state !== 'idle' && (
              <div className={`cmsg peer-draft ${draft.state}`} aria-live="polite">
                <span className="pd-label">✍️ {DRAFT_LABEL[draft.state]}{draft.state !== 'erased' && draft.state !== 'paused' && <span className="dots"><i /><i /><i /></span>}</span>
                {draft.state !== 'erased' && (
                  <div className="cbub draft">
                    {draft.text}{gone && <s key={draft.text.length} className="pd-gone">{gone}</s>}<span className="caret" />
                    <small>ще не відправлено</small>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {fresh > 0 && <button className="thr-new" onClick={toBottom}>↓ {fresh} нов{fresh === 1 ? 'е' : 'их'}</button>}
      {bad && <div className="thr-warn">🛡 OPSEC: схоже на {bad}. Приберіть це — і співрозмовник уже бачить набраний текст.</div>}
      <div className="thr-in">
        <textarea ref={input} rows={1} value={text} maxLength={2000} autoFocus={typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches}
          placeholder="Повідомлення… (адресат бачить набір наживо)"
          onChange={(e) => { setText(e.target.value); report(e.target.value); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button className="btn pri" disabled={!text.trim() || !!bad} onClick={() => send()} aria-label="Надіслати">➤</button>
      </div>
      {text.length > 1800 && <span className="mu xs thr-count">{text.length}/2000</span>}
    </div>
  );
}
