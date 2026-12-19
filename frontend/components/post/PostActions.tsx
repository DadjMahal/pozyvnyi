'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { k } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Comment, Post } from '@/lib/types';
import { Img } from '../ui';
import CommentsSheet from './CommentsSheet';
import ShareSheet from './ShareSheet';
import { BookmarkIcon, CommentIcon, HeartIcon, RepostIcon, ShareIcon } from './Icons';

type Sheet = null | 'comments' | 'share';
type Media = NonNullable<Post['media']>;

/** Медіа edge-to-edge (без заокруглень). Подвійний тап/клік — вподобати з анімацією серця. */
function MediaFrame({ media, onDoubleTap }: { media: Media; onDoubleTap: () => void }) {
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const tap = () => {
    const t = Date.now();
    if (t - last.current < 320) {
      last.current = 0;
      setBurst((b) => b + 1);
      onDoubleTap();
    } else {
      last.current = t;
    }
  };
  return (
    <div className={`media mframe${media.length > 1 ? ' album' : ''}`} onClick={tap}>
      {media.slice(0, 4).map((m, i) => m.type === 'video'
        ? <video key={i} className="mimg" src={m.url} controls preload="metadata" playsInline onClick={(e) => e.stopPropagation()} />
        : <Img key={i} className="mimg" src={m.url} alt="" />)}
      {media.length > 4 && <span className="alb-more">+{media.length - 4}</span>}
      {burst > 0 && <span key={burst} className="heart-burst" aria-hidden><HeartIcon size={96} filled /></span>}
    </div>
  );
}

/**
 * Публікація: медіа → дії (лайк, коментар, репост, поширити, зберегти) → текст під медіа.
 * Під дією — короткий перегляд двох останніх коментарів і посилання «всі коментарі».
 */
export default function PostActions({ post, slug, callsign }: { post: Post; slug?: string | null; callsign?: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const [st, setSt] = useState({
    liked: post.liked, likes: post.likes,
    reposted: !!post.reposted, reposts: post.repostsCount ?? 0,
    saved: !!post.saved,
    comments: post.commentsCount ?? 0, shares: post.sharesCount ?? 0,
  });
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Comment[]>(post.latestComments ?? []);
  const media = post.media ?? [];

  const refreshPreview = () => {
    if (st.comments <= 0) { setPreview([]); return; }
    api<{ comments: Comment[] }>(`/posts/${post.id}/comments`)
      .then((r) => setPreview(r.comments.slice(-2)))
      .catch(() => {});
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = `${origin}/${slug ?? ''}?post=${post.id}`;
  const text = `${callsign ?? 'ПОЗИВНИЙ'} на ПОЗИВНОМУ`;

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }

  // onlyOn — подвійний тап: лише ставить лайк, знятий не знімає
  const toggleLike = (onlyOn = false) => {
    if (!user) { toast('Увійдіть, щоб вподобати'); return; }
    if (onlyOn && st.liked) return;
    void run(async () => {
      const prev = st;
      setSt((x) => ({ ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) }));
      try {
        const r = await api<{ liked: boolean; likes: number }>(`/posts/${post.id}/like`, { method: 'POST' });
        setSt((x) => ({ ...x, liked: r.liked, likes: r.likes }));
      } catch (e) { setSt(prev); throw e; }
    });
  };

  const repost = () => { if (!user) { toast('Увійдіть, щоб поширити репост'); return; } void run(async () => {
    const prev = st;
    setSt((x) => ({ ...x, reposted: !x.reposted, reposts: x.reposts + (x.reposted ? -1 : 1) }));
    try {
      const r = await api<{ reposted: boolean; count: number }>(`/posts/${post.id}/repost`, { method: 'POST' });
      setSt((x) => ({ ...x, reposted: r.reposted, reposts: r.count }));
    } catch (e) { setSt(prev); throw e; }
  }); };

  const save = () => { if (!user) { toast('Увійдіть, щоб зберегти'); return; } void run(async () => {
    const prev = st;
    setSt((x) => ({ ...x, saved: !x.saved }));
    try {
      const r = await api<{ saved: boolean }>(`/posts/${post.id}/save`, { method: 'POST' });
      setSt((x) => ({ ...x, saved: r.saved }));
      toast(r.saved ? 'Збережено' : 'Прибрано зі збереженого');
    } catch (e) { setSt(prev); throw e; }
  }); };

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
        <button className={`pact ${st.reposted ? 'on' : ''}`} onClick={repost} aria-pressed={st.reposted} aria-label="Репост">
          <RepostIcon size={26} />{st.reposts > 0 && <b>{k(st.reposts)}</b>}
        </button>
        <button className="pact" onClick={() => setSheet('share')} aria-label="Поділитися">
          <ShareIcon size={26} />{st.shares > 0 && <b>{k(st.shares)}</b>}
        </button>
        <button className={`pact pact-end ${st.saved ? 'on' : ''}`} onClick={save} aria-pressed={st.saved} aria-label="Зберегти">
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
        <CommentsSheet postId={post.id} onCount={(n) => setSt((x) => ({ ...x, comments: n }))} onClose={() => { setSheet(null); refreshPreview(); }} />
      )}
      {sheet === 'share' && (
        <ShareSheet postId={post.id} url={url} text={text} onShared={() => setSt((x) => ({ ...x, shares: x.shares + 1 }))} onClose={() => setSheet(null)} />
      )}
    </>
  );
}
