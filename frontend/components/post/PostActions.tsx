'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { k } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Comment, Post } from '@/lib/types';
import { photoMeta, Img } from '../ui';
import CommentsSheet from './CommentsSheet';
import ShareSheet from './ShareSheet';
import { BookmarkIcon, CommentIcon, HeartIcon, RepostIcon, ShareIcon } from './Icons';

type Sheet = null | 'comments' | 'share';
type Media = NonNullable<Post['media']>;
type Mark = 'like' | 'repost' | 'save';
const FIELD: Record<Mark, 'liked' | 'reposted' | 'saved'> = { like: 'liked', repost: 'reposted', save: 'saved' };
const COUNT: Partial<Record<Mark, 'likes' | 'reposts'>> = { like: 'likes', repost: 'reposts' };

/** Медіа edge-to-edge. Пропорції — з першого фото (знає бекенд), тож кадр не стрибає. Подвійний тап — вподобати. */
function MediaFrame({ media, onDoubleTap }: { media: Media; onDoubleTap: () => void }) {
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const first = media[0];
  const meta = first?.type === 'photo' ? photoMeta(first.url) : null;
  const ratio = meta ? Math.min(1.91, Math.max(0.8, meta.w / meta.h)) : null;
  const tap = () => {
    const t = Date.now();
    if (t - last.current < 320) { last.current = 0; setBurst((b) => b + 1); onDoubleTap(); }
    else last.current = t;
  };
  return (
    <div className={`media mframe${media.length > 1 ? ' album' : ''}`} onClick={tap} style={ratio ? { aspectRatio: `${ratio}` } : undefined}>
      {media.slice(0, 4).map((m, i) => m.type === 'video'
        ? <video key={i} className="mimg" src={m.url} controls preload="metadata" playsInline onClick={(e) => e.stopPropagation()} />
        : <Img key={i} className="mimg" src={m.url} alt="" sizes="(max-width: 720px) 100vw, 640px" />)}
      {media.length > 4 && <span className="alb-more">+{media.length - 4}</span>}
      {burst > 0 && <span key={burst} className="heart-burst" aria-hidden><HeartIcon size={96} filled /></span>}
    </div>
  );
}

/**
 * Публікація: медіа → дії (лайк, коментар, репост, поширити, зберегти) → текст під медіа.
 * Позначки шлються як бажаний стан (PUT — є, DELETE — немає): кожен тап дає правильний фінальний стан.
 * Відповідь застарілого запиту не перетирає новіший стан (лічильник на кожну позначку свій).
 */
export default function PostActions({ post, slug, callsign }: { post: Post; slug?: string | null; callsign?: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const [st, setSt] = useState({
    liked: !!post.liked, likes: post.likes,
    reposted: !!post.reposted, reposts: post.repostsCount ?? 0,
    saved: !!post.saved,
    comments: post.commentsCount ?? 0, shares: post.sharesCount ?? 0,
  });
  const [sheet, setSheet] = useState<Sheet>(null);
  const [preview, setPreview] = useState<Comment[]>(post.latestComments ?? []);
  const seq = useRef<Partial<Record<Mark, number>>>({});
  const media = post.media ?? [];

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = `${origin}/${slug ?? ''}?post=${post.id}`;
  const text = `${callsign ?? 'ПОЗИВНИЙ'} на ПОЗИВНОМУ`;

  const refreshPreview = () => {
    if (st.comments <= 0) { setPreview([]); return; }
    api<{ comments: Comment[] }>(`/posts/${post.id}/comments`).then((r) => setPreview(r.comments.slice(-2))).catch(() => {});
  };

  /** Ставимо бажаний стан: UI миттєво, сервер — ідемпотентно; при помилці відкочуємо, якщо це останній тап */
  function setMark(m: Mark, on: boolean) {
    if (!user) { toast(m === 'like' ? 'Увійдіть, щоб вподобати' : m === 'repost' ? 'Увійдіть, щоб поширити репост' : 'Увійдіть, щоб зберегти'); return; }
    const f = FIELD[m], c = COUNT[m];
    if (st[f] === on) return;
    const before = st;
    const n = (seq.current[m] = (seq.current[m] ?? 0) + 1);
    setSt((x) => ({ ...x, [f]: on, ...(c ? { [c]: Math.max(0, x[c] + (on ? 1 : -1)) } : {}) }));
    api<{ on: boolean; count: number }>(`/posts/${post.id}/${m}`, { method: on ? 'PUT' : 'DELETE' })
      .then((r) => {
        if (n !== seq.current[m]) return; // є новіший тап — його відповідь важливіша
        setSt((x) => ({ ...x, [f]: r.on, ...(c ? { [c]: r.count } : {}) }));
        if (m === 'save') toast(r.on ? 'Збережено' : 'Прибрано зі збереженого');
      })
      .catch((e) => {
        if (n !== seq.current[m]) return;
        setSt((x) => ({ ...x, [f]: before[f], ...(c ? { [c]: before[c as 'likes'] } : {}) }));
        toast((e as Error).message);
      });
  }
  const toggleLike = (onlyOn = false) => { if (!onlyOn || !st.liked) setMark('like', !st.liked); };

  return (
    <>
      {media.length > 0 && <MediaFrame media={media} onDoubleTap={() => toggleLike(true)} />}

      <div className="pactions" role="group" aria-label="Дії з публікацією">
        <button className={`pact ${st.liked ? 'on' : ''}`} onClick={() => toggleLike()} aria-pressed={st.liked} aria-label="Вподобати">
          <span key={String(st.liked)} className="pico pop"><HeartIcon size={26} filled={st.liked} /></span>
          {st.likes > 0 && <b>{k(st.likes)}</b>}
        </button>
        <button className="pact" onClick={() => setSheet('comments')} aria-label="Коментарі">
          <CommentIcon size={26} />{st.comments > 0 && <b>{k(st.comments)}</b>}
        </button>
        <button className={`pact ${st.reposted ? 'on' : ''}`} onClick={() => setMark('repost', !st.reposted)} aria-pressed={st.reposted} aria-label="Репост">
          <RepostIcon size={26} />{st.reposts > 0 && <b>{k(st.reposts)}</b>}
        </button>
        <button className="pact" onClick={() => setSheet('share')} aria-label="Поділитися">
          <ShareIcon size={26} />{st.shares > 0 && <b>{k(st.shares)}</b>}
        </button>
        <button className={`pact pact-end ${st.saved ? 'on' : ''}`} onClick={() => setMark('save', !st.saved)} aria-pressed={st.saved} aria-label="Зберегти">
          <BookmarkIcon size={26} filled={st.saved} />
        </button>
      </div>

      {post.body && <p className="postbody">{post.body}</p>}
      {post.edited && <span className="mu xs edited-tag">змінено</span>}

      {st.comments > 0 && <button className="cmt-all" onClick={() => setSheet('comments')}>Переглянути всі коментарі ({k(st.comments)})</button>}
      {preview.map((c) => (
        <div className="cmt-line" key={c.id}><b>{c.author.name}</b> <span>{c.body}</span></div>
      ))}

      {sheet === 'comments' && (
        <CommentsSheet kind="posts" postId={post.id} onCount={(n) => setSt((x) => ({ ...x, comments: n }))} onClose={() => { setSheet(null); refreshPreview(); }} />
      )}
      {sheet === 'share' && (
        <ShareSheet postId={post.id} url={url} text={text} onShared={() => setSt((x) => ({ ...x, shares: x.shares + 1 }))} onClose={() => setSheet(null)} />
      )}
    </>
  );
}
