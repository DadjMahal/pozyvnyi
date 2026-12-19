'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { k } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Post } from '@/lib/types';
import CommentsSheet from './CommentsSheet';
import ShareSheet from './ShareSheet';

type Sheet = null | 'comments' | 'share';

/**
 * Панель дій під публікацією: вподобати, коментарі, репост, поділитися, зберегти.
 * Стан оптимістичний: відгук миттєвий, при помилці відкочуємо.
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

  const need = () => { toast('Увійдіть, щоб виконати дію'); return false; };
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = `${origin}/${slug ?? ''}?post=${post.id}`;
  const text = `${callsign ?? 'ПОЗИВНИЙ'} на ПОЗИВНОМУ`;

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }

  const like = () => { if (!user) return need(); return run(async () => {
    const prev = st;
    setSt((x) => ({ ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) }));
    try {
      const r = await api<{ liked: boolean; likes: number }>(`/posts/${post.id}/like`, { method: 'POST' });
      setSt((x) => ({ ...x, liked: r.liked, likes: r.likes }));
    } catch (e) { setSt(prev); throw e; }
  }); };

  const repost = () => { if (!user) return need(); return run(async () => {
    const prev = st;
    setSt((x) => ({ ...x, reposted: !x.reposted, reposts: x.reposts + (x.reposted ? -1 : 1) }));
    try {
      const r = await api<{ reposted: boolean; count: number }>(`/posts/${post.id}/repost`, { method: 'POST' });
      setSt((x) => ({ ...x, reposted: r.reposted, reposts: r.count }));
    } catch (e) { setSt(prev); throw e; }
  }); };

  const save = () => { if (!user) return need(); return run(async () => {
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
      <div className="pactions" role="group" aria-label="Дії з публікацією">
        <button className={`pact ${st.liked ? 'on' : ''}`} onClick={like} aria-pressed={st.liked} aria-label="Вподобати">
          <span className="pico">{st.liked ? '♥' : '♡'}</span><span>{k(st.likes)}</span>
        </button>
        <button className="pact" onClick={() => setSheet('comments')} aria-label="Коментарі">
          <span className="pico">💬</span><span>{k(st.comments)}</span>
        </button>
        <button className={`pact ${st.reposted ? 'on' : ''}`} onClick={repost} aria-pressed={st.reposted} aria-label="Репост">
          <span className="pico">⟲</span><span>{k(st.reposts)}</span>
        </button>
        <button className="pact" onClick={() => setSheet('share')} aria-label="Поділитися">
          <span className="pico">↗</span><span>{k(st.shares)}</span>
        </button>
        <button className={`pact pact-end ${st.saved ? 'on' : ''}`} onClick={save} aria-pressed={st.saved} aria-label="Зберегти">
          <span className="pico">{st.saved ? '🔖' : '⌑'}</span>
        </button>
      </div>

      {sheet === 'comments' && (
        <CommentsSheet postId={post.id} onCount={(n) => setSt((x) => ({ ...x, comments: n }))} onClose={() => setSheet(null)} />
      )}
      {sheet === 'share' && (
        <ShareSheet postId={post.id} url={url} text={text} onShared={() => setSt((x) => ({ ...x, shares: x.shares + 1 }))} onClose={() => setSheet(null)} />
      )}
    </>
  );
}
