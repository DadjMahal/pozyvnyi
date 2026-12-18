'use client';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { dayLabel, hhmm, opsecCheck, toneCheck } from '@/lib/format';
import { useChat, type PeerDraft } from '@/lib/useChat';
import type { ChatPeer, Presence } from '@/lib/types';

const PRESENCE: Record<Presence, string> = { here: 'у цьому чаті', online: 'онлайн', offline: 'не в мережі' };

/** Жива чернетка співрозмовника: набір, стирання (закреслення), пауза, «стер і не надіслав» */
function DraftBubble({ d, name }: { d: PeerDraft; name: string }) {
  if (d.state === 'idle') return null;
  const base = d.state === 'typing' ? d.text.slice(0, d.text.length - d.added.length) : d.text;
  const label = d.state === 'typing' ? `${name} пише` : d.state === 'erasing' ? `${name} стирає`
    : d.state === 'paused' ? `${name} · пауза` : `${name} стер(ла) — не надіслано`;
  return (
    <div className={`cmsg dwrap st-${d.state}`} aria-live="polite">
      <div className="cbub draft">
        <span className="dlabel">
          {d.state === 'erasing' ? '⌫ ' : d.state === 'cleared' ? '✕ ' : '✍️ '}{label}
          {(d.state === 'typing' || d.state === 'erasing') && <i className="ddots"><b /><b /><b /></i>}
        </span>
        <span className="dtext">
          {d.state === 'cleared'
            ? <s className="ddel all">{d.erased}</s>
            : <>{base}{d.state === 'typing' && d.added && <span className="dadd" key={`a${d.key}`}>{d.added}</span>}
                {d.state === 'erasing' && d.erased && <s className="ddel" key={`e${d.key}`}>{d.erased}</s>}
                {d.state !== 'paused' && <i className="dcaret" />}</>}
        </span>
      </div>
    </div>
  );
}

export default function ChatThread({ threadId, peer }: { threadId: number; peer: ChatPeer }) {
  const { msgs, seen, presence, draft, live, loading, hasMore, err, send, retry, discard, loadMore, pushDraft } = useChat(threadId);
  const [text, setText] = useState('');
  const [below, setBelow] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const prevH = useRef(0);

  // прилипання до низу: нові повідомлення/чернетка прокручують, якщо ви внизу; інакше — лічильник «↓ нові»
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (prevH.current && el.scrollTop < 40) { el.scrollTop = el.scrollHeight - prevH.current; } // догрузили історію
    else if (stick.current) el.scrollTop = el.scrollHeight;
    else setBelow((n) => n + 1);
    prevH.current = 0;
  }, [msgs.length, draft.key]);

  useEffect(() => { ta.current?.focus(); }, [threadId]);

  const onScroll = () => {
    const el = box.current!;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (stick.current) setBelow(0);
    if (el.scrollTop < 30 && hasMore && !prevH.current) { prevH.current = el.scrollHeight; loadMore().catch(() => { prevH.current = 0; }); }
  };

  const opsec = opsecCheck(text);
  const harsh = toneCheck(text);
  const change = (v: string) => {
    setText(v);
    pushDraft(v);
    const t = ta.current;
    if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 140)}px`; }
  };
  const submit = async () => {
    if (!text.trim() || opsec) return;
    const t = text;
    stick.current = true;
    setText('');
    if (ta.current) ta.current.style.height = 'auto';
    await send(t);
  };

  const lastMine = [...msgs].reverse().find((m) => m.mine && m.id > 0);

  return (
    <div className="cthread">
      <div className="cstatus">
        <span className={`pdot ${presence}`} />{PRESENCE[presence]}
        <span className="grow" />
        <span className={`live ${live ? 'on' : ''}`} title={live ? 'Зʼєднання наживо' : 'Перепідключення…'}>{live ? 'наживо' : 'зʼєднання…'}</span>
      </div>

      <div ref={box} className="chatbox" onScroll={onScroll} role="log" aria-label={`Чат з ${peer.name}`}>
        {loading && <div className="csk"><span className="sk" style={{ width: '60%', height: 34 }} /><span className="sk r" style={{ width: '45%', height: 34 }} /><span className="sk" style={{ width: '52%', height: 34 }} /></div>}
        {err && <p className="err sm">{err}</p>}
        {!loading && !msgs.length && <div className="cempty"><b>Почніть розмову 🫡</b><span className="mu xs">{peer.name} бачитиме ваш текст ще до відправки — так розмова чесніша.</span></div>}
        {hasMore && <div className="mu xs c">↑ гортайте вгору, щоб завантажити раніші</div>}
        {msgs.map((m, i) => {
          const newDay = i === 0 || new Date(msgs[i - 1].createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          const grouped = i > 0 && msgs[i - 1].mine === m.mine && !newDay;
          return (
            <Fragment key={m.clientId ?? m.id}>
              {newDay && <div className="cday"><span>{dayLabel(m.createdAt)}</span></div>}
              <div className={`cmsg ${m.mine ? 'mine' : ''} ${grouped ? 'grp' : ''} ${m.pending ? 'pending' : ''} ${m.failed ? 'failed' : ''}`}>
                <div className="cbub">{m.body}</div>
                <span className="cmeta">
                  {hhmm(m.createdAt)}
                  {m.mine && (m.failed ? <> · <button className="lnkbtn" onClick={() => retry(m.clientId!)}>повторити</button> · <button className="lnkbtn" onClick={() => discard(m.clientId!)}>✕</button></>
                    : m.pending ? <i className="tick" title="Надсилаємо">◷</i>
                    : <i className={`tick ${m.id <= seen ? 'seen' : ''}`} title={m.id <= seen ? 'Прочитано' : 'Доставлено'}>{m.id <= seen ? '✓✓' : '✓'}</i>)}
                </span>
                {m.failed && <span className="err xs">{m.error ?? 'Не надіслано'}</span>}
              </div>
            </Fragment>
          );
        })}
        {lastMine && lastMine.id <= seen && draft.state === 'idle' && <div className="cseen">Прочитано</div>}
        <DraftBubble d={draft} name={peer.name} />
      </div>

      {below > 0 && <button className="cnew" onClick={() => { stick.current = true; setBelow(0); box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }}>↓ нове</button>}

      <div className="ccompose">
        {text && (
          <div className={`chint ${opsec ? 'bad' : harsh ? 'warn' : ''}`}>
            {opsec ? `🛡 Схоже на ${opsec} — таке не надсилаємо. Приберіть із тексту.`
              : harsh ? `⚠ ${peer.name} уже бачить ці слова. Можна переформулювати — стерте теж буде видно.`
              : `👁 ${peer.name} бачить ваш текст наживо — подумайте, перш ніж писати`}
          </div>
        )}
        <div className="crow">
          <textarea ref={ta} rows={1} value={text} maxLength={2000} placeholder="Повідомлення…" aria-label="Повідомлення"
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
          <button className="btn pri csend" onClick={submit} disabled={!text.trim() || !!opsec} aria-label="Надіслати">➤</button>
        </div>
        {text.length > 1700 && <span className="mu xs">{2000 - text.length} символів лишилось</span>}
      </div>
    </div>
  );
}
