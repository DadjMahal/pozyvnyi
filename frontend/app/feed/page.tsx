'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { FeedItem } from '@/lib/types';
import PostActions from '@/components/post/PostActions';
import { Img } from '@/components/ui';

type Tab = 'following' | 'discover' | 'saved';
const TABS: [Tab, string][] = [['following', 'Стрічка'], ['discover', 'Для вас'], ['saved', 'Збережене']];

/** Стрічка: пости тих, за ким стежите (з репостами), популярне «Для вас», збережене. */
export default function FeedPage() {
  const { user, ready } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('following');
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (t: Tab, before?: string) => {
    setBusy(true);
    try {
      if (t === 'saved') {
        const r = await api<{ items: FeedItem[] }>('/me/saved');
        setItems(r.items); setNext(null); setHasMore(false);
      } else {
        const q = t === 'discover' ? '?tab=discover' : before ? `?before=${encodeURIComponent(before)}` : '';
        const r = await api<{ items: FeedItem[]; hasMore: boolean; next: string | null }>(`/me/feed${q}`);
        setItems((x) => (before && x ? [...x, ...r.items] : r.items));
        setNext(r.next); setHasMore(r.hasMore && !!r.next);
      }
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    setItems(null);
    load(tab);
  }, [user, tab, load]);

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
      <div className="viewtabs feedtabs" role="tablist" aria-label="Стрічка">
        {TABS.map(([k, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>
        ))}
      </div>

      {!items && [0, 1].map((i) => (
        <div className="card post" key={i} style={{ marginBottom: 10 }}>
          <div className="row"><span className="sk r" style={{ width: 36, height: 36 }} /><span className="grow"><span className="sk" style={{ width: '40%' }} /></span></div>
          <span className="sk" style={{ width: '70%', height: 12, marginTop: 12 }} />
          <span className="sk" style={{ width: '100%', aspectRatio: '4 / 3', marginTop: 12, borderRadius: 8, height: 'auto' }} />
        </div>
      ))}

      {items && items.length === 0 && (
        <div className="card empty">
          <div style={{ fontSize: 36 }}>{tab === 'saved' ? '🔖' : '🫡'}</div>
          <b>{tab === 'saved' ? 'Ще нічого не збережено' : tab === 'discover' ? 'Поки тихо' : 'Стрічка порожня'}</b>
          <p className="mu sm">{tab === 'saved' ? 'Натисніть 🔖 під публікацією, щоб повернутися до неї пізніше.' : 'Стежте за військовими — тут зʼявлятимуться їхні пости, фото, відео і твіти.'}</p>
          {tab !== 'saved' && <Link className="btn pri" href="/">Знайти військових</Link>}
        </div>
      )}

      {items?.map((it) => (
        <div className="feedwrap" key={it.kind === 'post' ? `p${it.post.id}-${it.at}` : `s${it.item.id}`}>
          {it.kind === 'post' && it.repostedBy && <div className="repostlbl">⟲ {it.repostedBy.callsign} поширив(ла)</div>}
          <Link className="feedwho" href={it.soldier.slug ? `/${it.soldier.slug}` : '/'}>
            <span className="av">{it.soldier.avatarUrl ? <Img src={it.soldier.avatarUrl} alt="" /> : ini(it.soldier.callsign)}</span>
            <span>{it.soldier.callsign} <span className="mu">· {ago(it.at)}</span></span>
          </Link>
          {it.kind === 'post' ? (
            <article className="card post">
              {/* текст першим; медіа — після нього, у вікні-розмірі з плейсхолдером */}
              {it.post.body && <p className="postbody">{it.post.body}</p>}
              {(it.post.media ?? []).length > 0 && (
                <div className={`media${(it.post.media ?? []).length > 1 ? ' album' : ''}`}>
                  {(it.post.media ?? []).slice(0, 4).map((m, i) => m.type === 'video'
                    ? <video key={i} className="mimg" src={m.url} controls preload="metadata" playsInline />
                    : <Img key={i} className="mimg" src={m.url} alt="" />)}
                </div>
              )}
              <PostActions post={it.post} slug={it.soldier.slug} callsign={it.soldier.callsign} />
            </article>
          ) : (
            <article className="card post">
              {it.item.caption && <p className="postbody">{it.item.caption}</p>}
              {it.item.coverUrl && <div className="media"><Img className="mimg" src={it.item.coverUrl} alt="" /></div>}
              {it.item.permalink && <a className="btn sm" style={{ marginTop: 10 }} href={it.item.permalink} target="_blank" rel="noopener noreferrer">Відкрити публікацію ↗</a>}
            </article>
          )}
        </div>
      ))}

      {hasMore && items && (
        <button className={`btn wide ${busy ? 'busy' : ''}`} disabled={busy} onClick={() => next && load(tab, next)}>Показати ще</button>
      )}
      {items && items.length > 0 && !hasMore && tab !== 'saved' && <div className="feedend mono">Ви переглянули все за останній час</div>}
    </div>
  );
}
