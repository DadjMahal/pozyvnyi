
'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { FeedItem, Post } from '@/lib/types';
import PostActions from '@/components/post/PostActions';
import PostFrame from '@/components/post/PostFrame';
import PostMenu from '@/components/post/PostMenu';
import { SocialCard } from '@/components/profile/parts';
import { confirmDialog } from '@/components/ConfirmDialog';

type Tab = 'feed' | 'saved';

/**
 * Стрічка — «листалка» (вертикальний snap) з гібридним алгоритмом сервера.
 * Пости і соцконтент — на одному каркасі, що й у профілі. «Збережене» — окремо.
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

  const openItem = (url?: string | null) => { if (url) window.open(url, '_blank', 'noopener'); };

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
            <div className="row phead"><span className="sk r" style={{ width: 36, height: 36 }} /><span className="grow"><span className="sk" style={{ width: '40%' }} /></span></div>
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
                <PostFrame owner={it.soldier} at={it.at} sub="Пост на ПОЗИВНИЙ" repostedBy={it.repostedBy?.callsign}
                  menu={it.post.mine ? <PostMenu post={it.post} onUpdated={updatePost} onDelete={() => removePost(it.post.id)} /> : null}>
                  <PostActions post={it.post} slug={it.soldier.slug} callsign={it.soldier.callsign} />
                </PostFrame>
              ) : (
                <SocialCard owner={it.soldier} i={it.item} onOpen={() => openItem(it.item.permalink)} />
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
