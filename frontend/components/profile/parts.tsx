'use client';
import { ago, k, money, pct } from '@/lib/format';
import { SOC } from '@/lib/theme';
import type { Goal, Post, Report, SocialItem } from '@/lib/types';
import { Img } from '../ui';

const hue = (id: number) => 40 + ((id * 47) % 140);
export const typeLabel = (i: SocialItem) => (i.type === 'tweet' ? 'пост' : i.network === 'tt' ? 'відео' : i.type === 'reel' ? 'Reels' : 'фото');
const dur = (s?: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : null);

export function Media({ i, mode, onOpen }: { i: SocialItem; mode: 'feed' | 'tile' | 'sq'; onOpen: () => void }) {
  const reel = i.type === 'reel';
  return (
    <button className={`smm ${mode} ${reel ? '' : 'photo'}`} onClick={onOpen} aria-label={i.caption ?? 'Публікація'}
      style={i.coverUrl ? undefined : { background: `linear-gradient(160deg,hsl(${hue(i.id)} 32% 28%),hsl(${(hue(i.id) + 50) % 360} 30% 9%))` }}>
      {i.coverUrl ? <Img src={i.coverUrl} alt="" className="smimg" /> : <span className="sme">{reel ? '▶' : '◫'}</span>}
      <span className="smb">{SOC[i.network].i}{reel ? ' ▶' : ''}</span>
      {mode === 'tile' && <span className="smc">{i.caption}<b>▶ {k(i.metric)}</b></span>}
      {mode === 'feed' && reel && <><span className="smv">▶ {k(i.metric)}</span>{dur(i.duration) && <span className="smd">{dur(i.duration)}</span>}</>}
    </button>
  );
}

export function GoalCard({ g, onDonate }: { g: Goal; onDonate?: () => void }) {
  const p = pct(g);
  const body = (
    <>
      <div className="row sb"><b>{g.title}</b>{g.closed ? <span className="tag ok">ЗАКРИТО ✓</span> : g.urgent ? <span className="tag warn">ТЕРМІНОВО</span> : null}</div>
      {g.description && <div className="mu sm">{g.description}</div>}
      <div className={`bar ${g.closed ? 'ok' : g.urgent ? 'urg' : ''}`} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%` }} /></div>
      <div className="row sb"><span className="mono">{money(g.raised)} з {money(g.target)}</span><span className="mono" style={{ color: 'var(--tx)' }}>{p}%</span></div>
      {!g.closed && onDonate && <span className="gcta">Підтримати →</span>}
    </>
  );
  return g.closed || !onDonate
    ? <div className={`card goal ${g.closed ? 'done' : ''}`}>{body}</div>
    : <button className="card goal" onClick={onDonate}>{body}</button>;
}

export function PostCard({ name, p, onLike, onThank, onDelete }: { name: string; p: Post; onLike: () => void; onThank?: () => void; onDelete?: () => void }) {
  const media = p.media ?? [];
  return (
    <article className="card post">
      <div className="row"><span className="sbadge site">◆</span><div className="grow"><b>{name}</b><div className="mono">Пост на ПОЗИВНИЙ · {ago(p.createdAt)}</div></div>
        {onDelete && <button className="x" title="Видалити пост" aria-label="Видалити пост" onClick={onDelete}>✕</button>}
      </div>
      {media.length > 0 && (
        <div className={`media${media.length > 1 ? ' album' : ''}`}>
          {media.slice(0, 4).map((m, i) => m.type === 'video'
            ? <video key={i} src={m.url} controls preload="metadata" playsInline />
            : <Img key={i} src={m.url} alt="" />)}
          {media.length > 4 && <span className="alb-more">+{media.length - 4}</span>}
        </div>
      )}
      {p.body && <p style={{ marginTop: media.length ? 0 : 10, whiteSpace: 'pre-wrap' }}>{p.body}</p>}
      <div className="row acts">
        <button className={`like ${p.liked ? 'on' : ''}`} onClick={onLike} aria-pressed={p.liked}>{p.liked ? '♥' : '♡'} {k(p.likes)}</button>
        {onThank && <button className="like" onClick={onThank}>💰 Задонатити за контент</button>}
      </div>
    </article>
  );
}

export function SocialCard({ i, onOpen, onThank }: { i: SocialItem; onOpen: () => void; onThank?: () => void }) {
  return (
    <article className="card post">
      <div className="row">
        <span className={`sbadge ${i.network}`}>{SOC[i.network].i}</span>
        <div className="grow"><b>{SOC[i.network].n}</b><div className="mono">{typeLabel(i)} · {ago(i.publishedAt)}</div></div>
        {i.pinned && <span className="mono" title="Закріплено">📌</span>}
      </div>
      {i.type === 'tweet' ? <p style={{ marginTop: 10, fontSize: 16 }}>{i.caption}</p> : <><Media i={i} mode="feed" onOpen={onOpen} />{i.caption && <p className="clamp3">{i.caption}</p>}</>}
      <div className="row acts">
        <span className="like">{i.type === 'reel' ? '▶' : '♡'} {k(i.metric)}</span>
        <button className="like" onClick={onOpen}>Відкрити</button>
        {onThank && <button className="like" onClick={onThank}>💰 Задонатити за контент</button>}
      </div>
    </article>
  );
}

export function ReportCard({ r, onConfirm }: { r: Report; onConfirm: () => void }) {
  return (
    <article className={`card rep ${r.receipts ? '' : 'warn'}`}>
      <div className="row sb"><span className="mono">Звіт · {new Date(r.publishedAt).toLocaleDateString('uk-UA')}</span>{r.receipts ? <span className="tag ok">ПІДТВЕРДЖЕНО ЧЕКАМИ</span> : <span className="tag warn">БЕЗ ЧЕКІВ</span>}</div>
      <h3 style={{ marginTop: 6 }}>{r.title}</h3>
      <div className="nums">
        <div><span className="mono">Зібрано</span><b>{money(r.raised)}</b></div>
        <div><span className="mono">Витрачено</span><b>{money(r.spent)}</b></div>
        <div><span className="mono">Залишок</span><b>{money(Math.max(0, r.raised - r.spent))}</b></div>
      </div>
      <p className="sm" style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
      {r.photos.length > 0 && <div className="thumbs">{r.photos.map((p) => <a key={p.id} href={p.url} target="_blank" rel="noreferrer"><Img src={p.url} alt="Фото до звіту" /></a>)}</div>}
      <div className="pills" style={{ marginTop: 10 }}><span className="pill">🧾 {r.receipts} чек(ів)</span><span className="pill">📷 {r.photos.length} фото</span><span className="pill">👥 {r.confirmations} підтверджень</span></div>
      <button className="btn sm" style={{ marginTop: 12 }} disabled={r.confirmed} onClick={onConfirm}>{r.confirmed ? '✓ Ви підтвердили' : '👍 Звіт переконливий'}</button>
    </article>
  );
}
