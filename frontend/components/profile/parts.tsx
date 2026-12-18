'use client';
import { ago, k, money, pct } from '@/lib/format';
import { SOC } from '@/lib/theme';
import type { Goal, Post, Report, SocialItem, Soldier } from '@/lib/types';

const hue = (id: number) => 40 + ((id * 47) % 140);
export const typeLabel = (i: SocialItem) => (i.type === 'tweet' ? 'пост' : i.network === 'tt' ? 'відео' : i.type === 'reel' ? 'Reels' : 'фото');

export function Media({ i, mode, onOpen }: { i: SocialItem; mode: 'feed' | 'tile' | 'sq'; onOpen: () => void }) {
  const reel = i.type === 'reel';
  return (
    <button className={`smm ${mode} ${reel ? '' : 'photo'}`} onClick={onOpen} aria-label={i.caption ?? 'Публікація'}
      style={i.coverUrl ? undefined : { background: `linear-gradient(160deg,hsl(${hue(i.id)} 32% 28%),hsl(${(hue(i.id) + 50) % 360} 30% 9%))` }}>
      {/* <img loading="lazy"> замість background-image: обкладинки поза екраном не вантажаться */}
      {i.coverUrl ? <img className="smi" src={i.coverUrl} alt="" loading="lazy" decoding="async" /> : <span className="sme">{reel ? '▶' : '◫'}</span>}
      <span className="smb">{SOC[i.network].i}{reel ? ' ▶' : ''}</span>
      {mode === 'tile' && <span className="smc">{i.caption}<b>▶ {k(i.metric)}</b></span>}
      {mode === 'feed' && reel && <><span className="smv">▶ {k(i.metric)}</span>{i.duration ? <span className="smd">{Math.floor(i.duration / 60)}:{String(i.duration % 60).padStart(2, '0')}</span> : null}</>}
    </button>
  );
}

export function GoalCard({ g, onDonate }: { g: Goal; onDonate?: () => void }) {
  const Tag = g.closed || !onDonate ? 'div' : 'button';
  return (
    <Tag className={`card goal ${g.closed ? 'done' : ''}`} onClick={g.closed ? undefined : onDonate}>
      <div className="row sb"><b>{g.title}</b>{g.closed ? <span className="tag ok">ЗАКРИТО ✓</span> : g.urgent ? <span className="tag warn">ТЕРМІНОВО</span> : null}</div>
      {g.description && <div className="mu sm">{g.description}</div>}
      <div className={`bar ${g.closed ? 'ok' : g.urgent ? 'urg' : ''}`}><i style={{ width: `${pct(g)}%` }} /></div>
      <div className="row sb"><span className="mono">{money(g.raised)} з {money(g.target)}</span><span className="mono" style={{ color: 'var(--tx)' }}>{pct(g)}%</span></div>
    </Tag>
  );
}

export function PostCard({ s, p, onLike, onThank, onDelete }: { s: Soldier; p: Post; onLike: () => void; onThank?: () => void; onDelete?: () => void }) {
  const media = p.media?.length ? p.media : (p.mediaUrl ? [{ url: p.mediaUrl, type: p.mediaType ?? 'photo' }] : []);
  return (
    <div className="card post">
      <div className="row"><span className="sbadge site">◆</span><div className="grow"><b>{s.callsign}</b><div className="mono">Пост на ПОЗИВНИЙ · {ago(p.createdAt)}</div></div>
        {onDelete && <button className="x" title="Видалити пост" aria-label="Видалити пост" onClick={onDelete}>✕</button>}
      </div>
      {media.length === 1 && (
        <div className="media">
          {media[0].type === 'video'
            ? <video src={media[0].url} controls preload="metadata" />
            : <img src={media[0].url} alt="" loading="lazy" decoding="async" />}
        </div>
      )}
      {media.length > 1 && (
        <div className="media album">
          {media.slice(0, 4).map((m, i) => m.type === 'video'
            ? <video key={i} src={m.url} controls preload="metadata" />
            : <img key={i} src={m.url} alt="" loading="lazy" decoding="async" className={i === 3 && media.length > 4 ? 'more' : ''} />)}
          {media.length > 4 && <span className="alb-more">+{media.length - 4}</span>}
        </div>
      )}
      {p.body && <p style={{ marginTop: media.length ? 0 : 10, whiteSpace: 'pre-wrap' }}>{p.body}</p>}
      <div className="row" style={{ marginTop: 10, gap: 0 }}>
        <button className={`like ${p.liked ? 'on' : ''}`} aria-pressed={p.liked} onClick={onLike}>{p.liked ? '♥' : '♡'} {k(p.likes)}</button>
        {onThank && <button className="like" onClick={onThank}>💰 Задонатити за контент</button>}
      </div>
    </div>
  );
}

export function SocialCard({ s, i, onOpen, onThank }: { s: Soldier; i: SocialItem; onOpen: () => void; onThank?: () => void }) {
  return (
    <div className="card post">
      <div className="row">
        <span className={`sbadge ${i.network}`}>{SOC[i.network].i}</span>
        <div className="grow"><b>{SOC[i.network].n}</b><div className="mono">{typeLabel(i)} · {ago(i.publishedAt)}</div></div>
        {i.pinned && <span className="mono">📌</span>}
      </div>
      {i.type === 'tweet' ? <p style={{ marginTop: 10, fontSize: 16 }}>{i.caption}</p> : <><Media i={i} mode="feed" onOpen={onOpen} /><p>{i.caption}</p></>}
      <div className="row" style={{ marginTop: 10, gap: 0 }}>
        <span className="like">{i.type === 'reel' ? '▶' : '♡'} {k(i.metric)}</span>
        <button className="like" onClick={onOpen}>Відкрити</button>
        {onThank && s.fun[0] && <button className="like" onClick={onThank}>{s.fun[0].emoji} {s.fun[0].title} за контент</button>}
      </div>
    </div>
  );
}

export function ReportCard({ r, onConfirm, busy }: { r: Report; onConfirm: () => void; busy?: boolean }) {
  return (
    <div className={`card rep ${r.receipts ? '' : 'warn'}`}>
      <div className="row sb"><span className="mono">Звіт · {new Date(r.publishedAt).toLocaleDateString('uk-UA')}</span>{r.receipts ? <span className="tag ok">ПІДТВЕРДЖЕНО ЧЕКАМИ</span> : <span className="tag warn">БЕЗ ЧЕКІВ</span>}</div>
      <h3 style={{ marginTop: 6 }}>{r.title}</h3>
      <div className="nums">
        <div><span className="mono">Зібрано</span><b>{money(r.raised)}</b></div>
        <div><span className="mono">Витрачено</span><b>{money(r.spent)}</b></div>
        <div><span className="mono">Залишок</span><b>{money(Math.max(0, r.raised - r.spent))}</b></div>
      </div>
      <p className="sm" style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
      {r.photos.length > 0 && <div className="thumbs">{r.photos.map((p) => <a key={p.id} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="" loading="lazy" decoding="async" /></a>)}</div>}
      <div className="pills" style={{ marginTop: 10 }}><span className="pill">🧾 {r.receipts} чек(ів)</span><span className="pill">📷 {r.photos.length} фото</span><span className="pill">👥 {r.confirmations} підтверджень</span></div>
      <button className={`btn sm ${busy ? 'busy' : ''}`} style={{ marginTop: 12 }} disabled={r.confirmed || busy} onClick={onConfirm}>{r.confirmed ? '✓ Ви підтвердили' : '👍 Звіт переконливий'}</button>
    </div>
  );
}
