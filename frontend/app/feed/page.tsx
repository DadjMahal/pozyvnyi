'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { FeedItem, Post } from '@/lib/types';
import PostActions from '@/components/post/PostActions';
import PostMenu from '@/components/post/PostMenu';
import { confirmDialog } from '@/components/ConfirmDialog';
import { Img } from '@/components/ui';

type Tab = 'feed' | 'saved';

/**
 * Стрічка — одна «листалка» (вертикальний snap, як у TikTok/Reels) на мобільному й десктопі.
 * Порядок і добір — гібридний алгоритм сервера (свіжість, взаємодії, підписки, верифіковані, різноманіття авторів).
 * «Збережене» — окремий список збережених публікацій.
 */
export default function FeedPage() {
  const { user, ready } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('feed');
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const seed = useRef(1);
  const rootRef = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (t: Tab, p: number) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try {
      if (t === 'saved') {
        const r = await api<{ items: FeedItem[] }>('/me/saved');
        setItems(r.items); setHasMore(false);
      } else {
        const r = await api<{ items: FeedItem[]; hasMore: boolean; next: number }>(`/me/feed?page=${p}&seed=${seed.current}`);
        setItems((x) => (p === 1 || !x ? r.items : [...x, ...r.items]));
        setPage(r.next); setHasMore(r.hasMore);
      }
    } catch (e) { toast((e as Error).message); }
    finally { busyRef.current = false; setBusy(false); }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    seed.current = Math.floor(Math.random() * 1000000) + 1;
    setItems(null); setPage(1);
    void load(tab, 1);
  }, [user, tab, load]);

  // підвантаження, коли долистали до кінця
  useEffect(() => {
    const el = sentinel.current;
    if (!el || tab !== 'feed' || !hasMore) return;
    const io = new IntersectionObserver((es) => { if (es[0]?.isIntersecting) void load('feed', page); }, { root: rootRef.current, rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [page, hasMore, tab, load]);

  const updatePost = (np: Post) => setItems((x) => (x ?? []).map((it) => (it.kind === 'post' && it.post.id === np.id ? { ...it, post: { ...it.post, ...np } } : it)));

  const removePost = async (id: number) => {
    if (!(await confirmDialog('Видалити цю публікацію? Відновити її не можна.', 'Видалити'))) return;
    try {
      await api(`/me/posts/${id}`, { method: 'DELETE' });
      setItems((x) => (x ?? []).filter((it) => it.kind !== 'post' || it.post.id !== id));
      toast('Публікацію видалено');
    } catch (e) { toast((e as Error).message); }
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
    <div className="feedshell">
      <div className="viewtabs feedtabs" role="tablist" aria-label="Стрічка">
        <button role="tab" aria-selected={tab === 'feed'} className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>Стрічка</button>
        <button role="tab" aria-selected={tab === 'saved'} className={tab === 'saved' ? 'on' : ''} onClick={() => setTab('saved')}>Збережене</button>
      </div>

      {!items && (
        <div className="snapfeed">
          <div className="snapitem"><div className="card post">
            <div className="row"><span className="sk r" style={{ width: 36, height: 36 }} /><span className="grow"><span className="sk" style={{ width: '40%' }} /></span></div>
            <span className="sk" style={{ width: '100%', aspectRatio: '4 / 5', marginTop: 12, borderRadius: 0, height: 'auto' }} />
          </div></div>
        </div>
      )}

      {items && items.length === 0 && (
        <div className="card empty" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 36 }}>{tab === 'saved' ? '🔖' : '🫡'}</div>
          <b>{tab === 'saved' ? 'Ще нічого не збережено' : 'Стрічка поки порожня'}</b>
          <p className="mu sm">{tab === 'saved' ? 'Натисніть 🔖 під публікацією, щоб повернутися до неї пізніше.' : 'Стежте за військовими — їхні пости, фото, відео й твіти зʼявлятимуться тут.'}</p>
          {tab !== 'saved' && <Link className="btn pri" href="/">Знайти військових</Link>}
        </div>
      )}

      {items && items.length > 0 && (
        <div className="snapfeed" ref={rootRef}>
          {items.map((it) => (
            <section className="snapitem" key={it.kind === 'post' ? `p${it.post.id}-${it.at}` : `s${it.item.id}`}>
              {it.kind === 'post' ? (
                <article className="card post">
                  {it.repostedBy && <div className="repostlbl">⟲ {it.repostedBy.callsign} поширив(ла)</div>}
                  <div className="row phead">
                    <Link className="feedwho" href={it.soldier.slug ? `/${it.soldier.slug}` : '/'}>
                      <span className="av">{it.soldier.avatarUrl ? <Img src={it.soldier.avatarUrl} alt="" /> : ini(it.soldier.callsign)}</span>
                      <span>{it.soldier.callsign} <span className="mu">· {ago(it.at)}</span></span>
                    </Link>
                    {it.post.mine && <PostMenu post={it.post} onUpdated={updatePost} onDelete={() => removePost(it.post.id)} />}
                  </div>
                  <PostActions post={it.post} slug={it.soldier.slug} callsign={it.soldier.callsign} />
                </article>
              ) : (
                <article className="card post">
                  <div className="row phead">
                    <Link className="feedwho" href={it.soldier.slug ? `/${it.soldier.slug}` : '/'}>
                      <span className="av">{it.soldier.avatarUrl ? <Img src={it.soldier.avatarUrl} alt="" /> : ini(it.soldier.callsign)}</span>
                      <span>{it.soldier.callsign} <span className="mu">· {ago(it.at)}</span></span>
                    </Link>
                  </div>
                  {it.item.coverUrl && <div className="media"><Img className="mimg" src={it.item.coverUrl} alt="" /></div>}
                  {it.item.caption && <p className="postbody">{it.item.caption}</p>}
                  {it.item.permalink && <a className="btn sm" style={{ margin: '8px 16px 0' }} href={it.item.permalink} target="_blank" rel="noopener noreferrer">Відкрити публікацію ↗</a>}
                </article>
              )}
            </section>
          ))}
          {tab === 'feed' && hasMore && <div ref={sentinel} className="snap-sentinel mono">{busy ? 'Завантажуємо…' : 'Ще публікації ↓'}</div>}
          {tab === 'feed' && !hasMore && <div className="snap-sentinel mono">Ви переглянули все за останній час</div>}
        </div>
      )}
    </div>
  );
}
