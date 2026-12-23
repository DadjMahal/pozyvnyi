'use client';
import Link from 'next/link';
import PostFrame, { type Owner } from '../post/PostFrame';
import CommentsSheet from '../post/CommentsSheet';
import { CommentIcon } from '../post/Icons';
import { useEffect, useRef, useState } from 'react';
import PostMenu from '../post/PostMenu';
import { ago, k, money, pct, time } from '@/lib/format';
import { SOC } from '@/lib/theme';
import type { BlockId, Goal, Post, Report, SocialItem, Soldier, StreamAnn } from '@/lib/types';
import { Img } from '../ui';
import PostActions from '../post/PostActions';

const hue = (id: number) => 40 + ((id * 47) % 140);
export const typeLabel = (i: SocialItem) => (i.type === 'tweet' ? 'пост' : i.network === 'tt' ? 'відео' : i.type === 'reel' ? 'Reels' : 'фото');

export function Media({ i, mode, onOpen }: { i: SocialItem; mode: 'feed' | 'tile' | 'sq'; onOpen: () => void }) {
  const reel = i.type === 'reel';
  // TikTok-плеєр (embed_url уже з autoplay=1&loop=1) підгружаємо автоматично, щойно картка у в'юпорті
  const canEmbed = mode === 'feed' && i.network === 'tt' && !!i.embedUrl;
  const box = useRef<HTMLButtonElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!canEmbed || !box.current) return;
    const el = box.current;
    const io = new IntersectionObserver((entries) => setInView(!!entries[0]?.isIntersecting), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [canEmbed]);
  return (
    <button ref={box} className={`smm ${mode} ${reel ? '' : 'photo'}`} onClick={onOpen} aria-label={i.caption ?? 'Публікація'}
      style={i.coverUrl ? undefined : { background: `linear-gradient(160deg,hsl(${hue(i.id)} 32% 28%),hsl(${(hue(i.id) + 50) % 360} 30% 9%))` }}>
      {/* <img loading="lazy"> замість background-image: обкладинки поза екраном не вантажаться */}
      {canEmbed && inView
        ? <iframe className="smi" src={i.embedUrl ?? ''} title={i.caption ?? 'TikTok'} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" style={{ border: 0 }} />
        : i.coverUrl ? <Img className="smi" src={i.coverUrl} alt="" /> : <span className="sme">{reel ? '▶' : '◫'}</span>}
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

export function PostCard({ s, p, onThank, onDelete }: { s: Soldier; p: Post; onThank?: () => void; onDelete?: () => void }) {
  const [cur, setCur] = useState(p);
  useEffect(() => setCur(p), [p]);
  return (
    <PostFrame owner={{ slug: s.slug, callsign: s.callsign, avatarUrl: s.avatarUrl }} at={cur.createdAt} sub="Пост на ПОЗИВНИЙ" id={`post-${p.id}`}
      menu={cur.mine ? <PostMenu post={cur} onUpdated={setCur} onDelete={onDelete} /> : null}>
      <PostActions post={cur} slug={s.slug} callsign={s.callsign} />
      {onThank && <button className="like thank" onClick={onThank}>💰 Задонатити за контент</button>}
    </PostFrame>
  );
}

/** Публікація з соцмережі (IG / TikTok / X): той самий каркас, свої коментарі ПОЗИВНОГО */
export function SocialCard({ owner, i, onOpen, onThank }: { owner: Owner & { fun?: { emoji: string; title: string }[] }; i: SocialItem; onOpen: () => void; onThank?: () => void }) {
  const [sheet, setSheet] = useState(false);
  const [count, setCount] = useState(i.commentsCount ?? 0);
  const fun = owner.fun?.[0];
  return (
    <PostFrame owner={owner} at={i.publishedAt ?? null} sub={`${SOC[i.network].n} · ${typeLabel(i)}`} id={`social-${i.id}`}
      menu={i.pinned ? <span className="mono pin-tag">📌</span> : null}>
      {i.type === 'tweet'
        ? <p className="tweet-text">{i.caption}</p>
        : <Media i={i} mode="feed" onOpen={onOpen} />}
      {i.type !== 'tweet' && i.caption && <p className="postbody">{i.caption}</p>}
      <div className="pactions">
        <button className="pact" onClick={onOpen} aria-label="Відкрити публікацію">
          <span className="pico">{i.type === 'reel' ? '▶' : '↗'}</span><b>{k(i.metric)}</b>
        </button>
        <button className="pact" onClick={() => setSheet(true)} aria-label="Коментарі">
          <CommentIcon size={26} />{count > 0 && <b>{k(count)}</b>}
        </button>
      </div>
      {onThank && <button className="like thank" onClick={onThank}>{fun ? `${fun.emoji} ${fun.title} за контент` : '💰 Задонатити за контент'}</button>}
      {sheet && <CommentsSheet kind="social-items" postId={i.id} onCount={setCount} onClose={() => setSheet(false)} />}
    </PostFrame>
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

const PLATFORM: Record<StreamAnn['platform'], string> = { tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube', instagram: 'Instagram', other: 'платформі' };

/** Анонс стріму: оголошення на сторінці. Сам стрім — на зовнішній платформі. */
export function Announce({ a }: { a: StreamAnn }) {
  return (
    <section className="card announce" aria-label="Анонс стріму">
      <div className="ann-top"><span className="ann-pill">АНОНС</span><span className="mono">{PLATFORM[a.platform]}</span></div>
      <h3>{a.title}</h3>
      <div className="ann-when">{time(a.at)}</div>
      {a.url && <a className="btn pri sm" href={a.url} target="_blank" rel="noopener noreferrer">Перейти на {PLATFORM[a.platform]} ↗</a>}
    </section>
  );
}

/** Сітка публікацій (як в інстаграмі): 3 в ряд, тап відкриває пост */
export function PostGrid({ s, onOpen }: { s: Soldier; onOpen: (id: number) => void }) {
  if (!s.posts.length) return <div className="card empty mu">Публікацій ще немає</div>;
  return (
    <div className="pgrid">
      {s.posts.map((p) => {
        const m = p.media?.[0];
        return (
          <button key={p.id} className="pgrid-i" onClick={() => onOpen(p.id)} aria-label="Відкрити публікацію">
            {m
              ? (m.type === 'video' ? <span className="pgrid-txt">▶</span> : <Img className="mimg" src={m.url} alt="" sizes="(max-width: 720px) 33vw, 240px" />)
              : <span className="pgrid-txt">{p.body.slice(0, 90)}</span>}
            {(p.media?.length ?? 0) > 1 && <span className="pgrid-badge">▣</span>}
          </button>
        );
      })}
    </div>
  );
}

const SETUP: Partial<Record<BlockId, { tab: string; hint: string }>> = {
  fun: { tab: 'content', hint: 'Смаколики: донат в один тап' },
  goals: { tab: 'content', hint: 'Збір із ціллю і звітом з чеками' },
  links: { tab: 'content', hint: 'Сайт, канал або посилання на збір' },
  reports: { tab: 'content', hint: 'Звіти зʼявляться після закриття збору' },
  feed: { tab: 'content', hint: 'Пости зʼявляться після першої публікації' },
  stream: { tab: 'stream', hint: 'Анонс стріму: дата, платформа і посилання' },
  ig: { tab: 'soc', hint: 'Підключіть Instagram' },
  x: { tab: 'soc', hint: 'Підключіть X' },
  socials: { tab: 'soc', hint: 'Підключіть акаунти — покажемо аудиторію' },
  supporters: { tab: 'mono', hint: 'Зʼявиться після перших донатів через monobank' },
  trust: { tab: 'content', hint: 'Збори зі звітами підвищують довіру' },
};

/** Порожній модуль на своєму місці — видно лише власнику; веде у відповідний розділ кабінету */
export function SetupTile({ id }: { id: BlockId }) {
  const cfg = SETUP[id] ?? { tab: 'design', hint: '' };
  return (
    <Link className="setup-tile" href={`/cabinet?tab=${cfg.tab}`}>
      <span className="setup-title">Ще не налаштовано</span>
      {cfg.hint && <span className="setup-hint mu xs">{cfg.hint}</span>}
      <span className="setup-go">Налаштувати →</span>
    </Link>
  );
}
