'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { FeedItem } from '@/lib/types';
import { Img } from '@/components/ui';

/** Стрічка: пости й публікації тих, за ким ви стежите. */
export default function FeedPage() {
  const { user, ready } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (before?: string) => {
    setBusy(true);
    try {
      const r = await api<{ items: FeedItem[]; hasMore: boolean; next: string | null }>(`/me/feed${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setItems((x) => (before && x ? [...x, ...r.items] : r.items));
      setNext(r.next);
      setHasMore(r.hasMore && !!r.next);
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }, [toast]);

  useEffect(() => { if (user) load(); }, [user, load]);

  // лайк оптимістичний: відгук миттєвий, при помилці відкочуємо
  const like = async (id: number) => {
    const flip = (liked: boolean, likes: number) => ({ liked: !liked, likes: likes + (liked ? -1 : 1) });
    setItems((x) => x && x.map((it) => (it.kind === 'post' && it.post.id === id ? { ...it, post: { ...it.post, ...flip(it.post.liked, it.post.likes) } } : it)));
    try {
      const r = await api<{ liked: boolean; likes: number }>(`/posts/${id}/like`, { method: 'POST' });
      setItems((x) => x && x.map((it) => (it.kind === 'post' && it.post.id === id ? { ...it, post: { ...it.post, ...r } } : it)));
    } catch (e) {
      setItems((x) => x && x.map((it) => (it.kind === 'post' && it.post.id === id ? { ...it, post: { ...it.post, ...flip(it.post.liked, it.post.likes) } } : it)));
      toast((e as Error).message);
    }
  };

  if (ready && !user) return (
    <div className="narrow c">
      <div className="card empty">
        <div style={{ fontSize: 40 }}>📰</div>
        <h2>Ваша стрічка</h2>
        <p className="mu sm">Увійдіть і стежте за військовими — їхні пости та публікації зʼявляться тут.</p>
        <Link className="btn pri" href="/join">Увійти</Link>
      </div>
    </div>
  );

  return (
    <div className="wrap" style={{ maxWidth: 620 }}>
      <div className="sh" style={{ marginTop: 6 }}><span className="mono">[ СТРІЧКА ]</span><span className="mu sm">за ким стежите</span></div>

      {!items && [0, 1].map((i) => (
        <div className="card post" key={i} style={{ marginBottom: 10 }}>
          <div className="row"><span className="sk r" style={{ width: 36, height: 36 }} /><span className="grow"><span className="sk" style={{ width: '40%' }} /></span></div>
          <span className="sk" style={{ width: '100%', height: 160, marginTop: 12, borderRadius: 8 }} />
        </div>
      ))}

      {items && items.length === 0 && (
        <div className="card empty">
          <div style={{ fontSize: 36 }}>🫡</div>
          <b>Стрічка порожня</b>
          <p className="mu sm">Стежте за військовими — тут зʼявлятимуться їхні пости, фото, відео і твіти.</p>
          <Link className="btn pri" href="/">Знайти військових</Link>
        </div>
      )}

      {items?.map((it) => (
        <div className="feedwrap" key={it.kind === 'post' ? `p${it.post.id}` : `s${it.item.id}`}>
          <Link className="feedwho" href={it.soldier.slug ? `/${it.soldier.slug}` : '/'}>
            <span className="av">{it.soldier.avatarUrl ? <Img src={it.soldier.avatarUrl} alt="" /> : ini(it.soldier.callsign)}</span>
            <span>{it.soldier.callsign} <span className="mu">· {ago(it.at)}</span></span>
          </Link>
          {it.kind === 'post' ? (
            <article className="card post">
              {(it.post.media ?? []).length > 0 && (
                <div className={`media${(it.post.media ?? []).length > 1 ? ' album' : ''}`}>
                  {(it.post.media ?? []).slice(0, 4).map((m, i) => m.type === 'video'
                    ? <video key={i} src={m.url} controls preload="metadata" playsInline />
                    : <Img key={i} src={m.url} alt="" />)}
                </div>
              )}
              {it.post.body && <p style={{ whiteSpace: 'pre-wrap', marginTop: (it.post.media?.length ?? 0) ? 0 : 6 }}>{it.post.body}</p>}
              <div className="row" style={{ marginTop: 8, gap: 0 }}>
                <button className={`like ${it.post.liked ? 'on' : ''}`} onClick={() => like(it.post.id)} aria-pressed={it.post.liked}>{it.post.liked ? '♥' : '♡'} {it.post.likes}</button>
              </div>
            </article>
          ) : (
            <article className="card post">
              {it.item.coverUrl && <div className="media"><Img src={it.item.coverUrl} alt="" /></div>}
              {it.item.caption && <p style={{ whiteSpace: 'pre-wrap' }}>{it.item.caption}</p>}
              {it.item.permalink && <a className="btn sm" href={it.item.permalink} target="_blank" rel="noopener noreferrer">Відкрити публікацію ↗</a>}
            </article>
          )}
        </div>
      ))}

      {hasMore && items && (
        <button className={`btn wide ${busy ? 'busy' : ''}`} disabled={busy} onClick={() => next && load(next)}>Показати ще</button>
      )}
      {items && items.length > 0 && !hasMore && <div className="feedend mono">Ви переглянули все за останній час</div>}
    </div>
  );
}
