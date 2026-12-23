'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, copyText, ini, k, money, tlabel } from '@/lib/format';
import { BT, NETS, SOC, themeStyle, BLOCKS, normalizeBlocks } from '@/lib/theme';
import { useAction } from '@/lib/toast';
import type { BlockId, Net, SocialItem, Soldier } from '@/lib/types';
import { openChat } from '@/lib/chat';
import DonateModal, { type ContentRef, type DonateTarget } from '../DonateModal';
import Modal from '../Modal';
import { TrustBars, TrustRing, VBadge } from '../Trust';
import { PostComposer, ReportComposer } from './Composers';
import { Announce, GoalCard, Media, PostCard, PostGrid, ReportCard, SetupTile, SocialCard, typeLabel } from './parts';
import PeopleSheet from './PeopleSheet';
import { confirmDialog } from '../ConfirmDialog';
import { GearIcon, ShieldCheckIcon } from '../post/Icons';
import ProfileChecklist from '../cabinet/ProfileChecklist';
import FollowButton from '../FollowButton';
import { Img } from '../ui';

type ModalState =
  | { kind: 'donate'; target: DonateTarget; content?: ContentRef }
  | { kind: 'donate-pick'; content?: ContentRef }
  | { kind: 'trust' } | { kind: 'soc'; net: Net } | { kind: 'social'; item: SocialItem }
  | { kind: 'wpost' } | { kind: 'wreport' } | { kind: 'people'; mode: 'followers' | 'following' } | { kind: 'post'; id: number } | null;

const pinSort = (a: { pinned?: boolean; at?: string | null }, b: { pinned?: boolean; at?: string | null }) =>
  Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime();

export default function ProfileView({ initial, preview = false }: { initial: Soldier; preview?: boolean }) {
  const { user } = useAuth();
  const { busy, run, toast } = useAction();
  const [s, setS] = useState(initial);
  const [modal, setModal] = useState<ModalState>(null);
  const [ff, setFf] = useState<'all' | 'site' | Net>('all');
  const [lim, setLim] = useState(5);
  const [mfab, setMfab] = useState(false);
  const [view, setView] = useState<'list' | 'grid'>('list');

  useEffect(() => setS(initial), [initial]);
  const reload = useCallback(() => api<Soldier>(`/soldiers/${initial.slug}`).then(setS).catch(() => {}), [initial.slug]);
  // SSR віддає гостьову (кешовану) версію; авторизованому довантажуємо персональну: лайки, підтвердження
  useEffect(() => { if (!preview && user) reload(); }, [user?.id, preview, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const own = user?.soldier?.slug === s.slug;
  const mine = own && !preview;
  // ?new=post|report — швидкий перехід із кабінету одразу у форму
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get('new');
    if (mine && (want === 'post' || want === 'report')) {
      setModal({ kind: want === 'post' ? 'wpost' : 'wreport' });
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [mine]);

  const vis = useMemo(() => s.social.filter((i) => !i.hidden), [s.social]);
  const thank = (content: ContentRef) => setModal({ kind: 'donate-pick', content });
  const needAuth = () => toast('Увійдіть, щоб виконати дію');

  const confirm = (id: number) => (user ? run(`conf${id}`, async () => {
    const r = await api<{ confirmations: number }>(`/reports/${id}/confirm`, { method: 'POST' });
    setS((x) => ({ ...x, reports: x.reports.map((p) => (p.id === id ? { ...p, confirmed: true, confirmations: r.confirmations } : p)) }));
  }, 'Дякуємо! Ваше підтвердження враховано в рейтингу') : needAuth());
  async function share() {
    const url = `${window.location.origin}/${s.slug}`;
    if (navigator.share) { try { await navigator.share({ title: s.callsign, url }); } catch { /* скасовано */ } return; }
    toast((await copyText(url)) ? 'Посилання скопійовано ✓' : url);
  }

  const tot = s.followers.ig + s.followers.tt + s.followers.x + (s.followers.fb ?? 0);

  const blocks: Record<BlockId, () => ReactNode> = {
    trust: () => (
      <>
      <button className="card trustbox" onClick={() => setModal({ kind: 'trust' })}>
        <TrustRing v={s.trust.score} />
        <div className="grow"><span className="mono">Рейтинг довіри</span><div style={{ fontWeight: 800, fontSize: 17 }}>{tlabel(s.trust.score)}</div><div className="mu xs">{s.trust.reports} звіт(ів) · {s.trust.confirmations} підтверджень донатерів</div></div>
        <span className="mu">→</span>
      </button>
      {mine && !preview && <ProfileChecklist me={s} go={(t) => { window.location.href = `/cabinet?tab=${t}`; }} />}
      </>
    ),
    socials: () => tot > 0 && (
      <>
        <div className="soc">{NETS.filter((n) => n === 'tt').map((n) => <button key={n} onClick={() => setModal({ kind: 'soc', net: n })}><span className="mono">{SOC[n].n}</span><b>{s.followers[n] ? k(s.followers[n]) : '—'}</b></button>)}</div>
        <div className="mono c" style={{ marginTop: 8 }}>Сукупна аудиторія · {k(tot)}</div>
      </>
    ),
    fun: () => s.fun.length > 0 && (
      <div className="fun">{s.fun.map((f) => <button key={f.id} className="fi" onClick={() => setModal({ kind: 'donate', target: { type: 'fun', item: f } })}><span className="em">{f.emoji}</span><b>{f.title}</b><span className="mono">₴{Math.round(f.price / 100)}</span></button>)}</div>
    ),
    goals: () => s.goals.length > 0 && s.goals.map((g) => <GoalCard key={g.id} g={g} onDonate={() => setModal({ kind: 'donate', target: { type: 'goal', goal: g } })} />),
    stream: () => (s.stream ? <Announce a={s.stream} /> : null),
    links: () => s.links.length > 0 && s.links.map((l) => <a key={l.id} className="lnk" href={l.url} target="_blank" rel="noopener noreferrer"><span>{l.emoji || '🔗'}</span><b>{l.title}</b><span className="mu">↗</span></a>),
    supporters: () => s.supporters.length > 0 && <div className="feed">{s.supporters.slice(0, 6).map((x, i) => <div key={i}><span>{x.name}</span><span className="mu">{x.label}</span></div>)}</div>,
    ig: () => {
      const r = vis.filter((i) => i.network === 'ig').slice(0, 9);
      return r.length > 0 && <div className="igg">{r.map((i) => <Media key={i.id} i={i} mode="sq" onOpen={() => setModal({ kind: 'social', item: i })} />)}</div>;
    },
    x: () => {
      const r = vis.filter((i) => i.network === 'x').slice(0, 3);
      return r.length > 0 && r.map((i) => <SocialCard key={i.id} owner={s} i={i} onOpen={() => setModal({ kind: 'social', item: i })} />);
    },
    feed: () => {
      if (!s.posts.length && !vis.length) return null;
      const nets = NETS.filter((n) => vis.some((i) => i.network === n));
      const all = [
        ...s.posts.map((p) => ({ key: `p${p.id}`, src: 'site' as const, at: p.createdAt, pinned: false, node: <PostCard key={`p${p.id}`} s={s} p={p} onThank={() => thank({ type: 'post', id: p.id })} onDelete={mine ? () => void confirmDialog('Видалити цей пост?', 'Видалити').then((ok) => ok && run(`del${p.id}`, async () => { await api(`/me/posts/${p.id}`, { method: 'DELETE' }); await reload(); }, 'Пост видалено')) : undefined} /> })),
        ...vis.map((i) => ({ key: `s${i.id}`, src: i.network, at: i.publishedAt, pinned: i.pinned, node: <SocialCard key={`s${i.id}`} owner={s} i={i} onOpen={() => setModal({ kind: 'social', item: i })} onThank={() => thank({ type: 'social', id: i.id })} /> })),
      ].filter((x) => ff === 'all' || x.src === ff).sort(pinSort);
      return (
        <>
          {!preview && s.posts.length > 0 && (
            <div className="viewtabs" role="tablist" aria-label="Вигляд публікацій">
              <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>▤ Стрічка</button>
              <button role="tab" aria-selected={view === 'grid'} className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>▦ Сітка</button>
            </div>
          )}
          <div className="chips" style={{ marginBottom: 10 }}>
            {([['all', 'Усе'], ['site', 'На сайті'], ...nets.map((n) => [n, SOC[n].n])] as [typeof ff, string][]).map(([v, n]) => <button key={v} className={`chip ${ff === v ? 'on' : ''}`} aria-pressed={ff === v} onClick={() => { setFf(v); setLim(5); }}>{n}</button>)}
          </div>
          {view === 'grid' && !preview && s.posts.length > 0
            ? <PostGrid s={s} onOpen={(id) => setModal({ kind: 'post', id })} />
            : (all.length ? all.slice(0, lim).map((x) => x.node) : <div className="card empty mu">Поки порожньо</div>)}
          {view === 'list' && all.length > lim && <button className="btn wide" onClick={() => setLim(lim + 10)}>Показати ще {Math.min(10, all.length - lim)} з {all.length - lim}</button>}
        </>
      );
    },
    reports: () => s.reports.length > 0 && s.reports.map((r) => <ReportCard key={r.id} r={r} busy={busy === `conf${r.id}`} onConfirm={() => confirm(r.id)} />),
  };

  let n = 0;
  const rendered = normalizeBlocks(s.design.blocks).filter((b) => b.on).map((b) => {
    const node = blocks[b.id]?.();
    if (!node) {
      if (!(mine && !preview)) return null;
      const mt = BT[b.id];
      n++;
      return (
        <section key={b.id}>
          <div className="sh"><span className="mono">[{String(n).padStart(2, '0')}] {mt?.[0] ?? BLOCKS[b.id]}</span><span className="mu sm">{mt?.[1] ?? ''}</span></div>
          <SetupTile id={b.id} />
        </section>
      );
    }
    const m = BT[b.id];
    if (!m) return <div className="blkw" key={b.id}>{node}</div>;
    n++;
    return (
      <section key={b.id}>
        <div className="sh"><span className="mono">[{String(n).padStart(2, '0')}] {m[0]}</span><span className="mu sm">{m[1]}</span></div>
        {node}
      </section>
    );
  });

  return (
    <div className={`pg shape-${s.design.shape} ${s.coverUrl ? 'has-cover' : ''}`} style={themeStyle(s.design, s.coverUrl, preview)}>
      <div className="page">
        {/* підложка (backdrop) = фон смужки з адресою і кнопкою «Поділитись» */}
        <div className="cover tac" style={s.backdropUrl ? { backgroundImage: `linear-gradient(rgba(6,8,4,.45), rgba(6,8,4,.55)), url(${JSON.stringify(s.backdropUrl)})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
          <span className="mono">pozyvnyi.ua/{s.slug}</span><button className="icon" onClick={share}>⧉ Поділитись</button>
        </div>
        <div className="head">
          <div className="avwrap">
            <div className="av xl">{s.avatarUrl ? <Img src={s.avatarUrl} alt={s.callsign} /> : ini(s.callsign)}</div>
          </div>
          <h1>{s.callsign}</h1>
          <VBadge status={s.status} />
        {s.sponsor && (
          <Link className="sponsor-badge" href={`/${s.sponsor.slug}`} title={`Поручитель: ${s.sponsor.callsign}`}>
            <ShieldCheckIcon size={13} /> Є поручитель
          </Link>
        )}
          {s.roleTitle ? <div className="mu sm">{s.roleTitle}</div> : null}
          {(s.front || s.unit) ? <div className="mono">◉ {s.front || s.unit}{s.since ? ` · з ${s.since}` : ''}</div> : null}
          {s.bio && <p className="bio">{s.bio}</p>}
          {!preview && (
            <div className="pstats" role="list">
              <div role="listitem"><b>{s.postsCount ?? s.posts.length}</b><span>публікацій</span></div>
              <button role="listitem" onClick={() => setModal({ kind: 'people', mode: 'followers' })}><b>{s.platformFollowers ?? 0}</b><span>стежать</span></button>
              <button role="listitem" onClick={() => setModal({ kind: 'people', mode: 'following' })}><b>{s.followingCount ?? 0}</b><span>стежить</span></button>
            </div>
          )}
          <div className="row wrapx" style={{ justifyContent: 'center', marginTop: 6 }}>
            {!mine && !preview && <FollowButton soldier={s} onChange={(f, n) => setS((x) => ({ ...x, following: f, platformFollowers: n }))} />}
            {mine && <>
              <button className="btn pri sm" onClick={() => setModal({ kind: 'wpost' })}>＋ Пост</button>
              <button className="btn sm" onClick={() => setModal({ kind: 'wreport' })}>📋 Звіт</button>
              
              <button className="btn sm" onClick={() => openChat()}>💬 Чати</button>
              <Link className="btn sm icon-only" href="/cabinet?tab=design" aria-label="Налаштувати" title="Налаштувати"><GearIcon size={18} /></Link>
            </>}
            {!own && <button className="btn pri sm" onClick={() => openChat(s.slug)}>💬 Написати</button>}
            {!own && s.donate.enabled && <button className="btn sm" onClick={() => setModal({ kind: 'donate', target: { type: 'free' } })}>💛 Підтримати</button>}
          </div>
        </div>
        {s.status !== 'verified' && <div className="alert" style={{ marginTop: 16 }}>{s.status === 'pending' ? 'Профіль проходить верифікацію.' : 'Профіль не верифіковано.'} Донатити можна, але рейтинг довіри поки низький.</div>}
        
        {rendered}

        {mine && (
          <>
            <button className="mfab-toggle" onClick={() => setMfab(!mfab)} title="Додати контент" aria-expanded={mfab}>{mfab ? '✕' : '＋'}</button>
            <div className={`mfab ${mfab ? 'open' : ''}`}>
              <button className="btn pri" onClick={() => { setMfab(false); setModal({ kind: 'wpost' }); }}>＋ Пост</button>
              <button className="btn" onClick={() => { setMfab(false); setModal({ kind: 'wreport' }); }}>📋 Звіт</button>
            </div>
          </>
        )}

        <section>
          <div className="sh"><span className="mono">[ СТРІМИ ]</span><span className="mu sm">військові в live</span></div>
          <div className="card empty tac" style={{ padding: 26 }}>
            <div style={{ fontSize: 34 }}>🎥</div>
            <b>Coming Soon</b>
            <div className="mu sm">Стріми з фронту — плануємо на наступний реліз</div>
          </div>
        </section>
      </div>

      {modal?.kind === 'people' && <PeopleSheet slug={s.slug} mode={modal.mode} onClose={() => setModal(null)} />}
      {modal?.kind === 'post' && (() => {
        const p = s.posts.find((x) => x.id === modal.id);
        return p ? (
          <Modal title="Публікація" onClose={() => setModal(null)}>
            <PostCard s={s} p={p} onThank={() => thank({ type: 'post', id: p.id })} />
          </Modal>
        ) : null;
      })()}
      {modal?.kind === 'donate' && <DonateModal soldier={s} target={modal.target} content={modal.content} onClose={() => setModal(null)} onDone={reload} />}
      {modal?.kind === 'wpost' && <PostComposer s={s} onClose={() => setModal(null)} onDone={reload} />}
      {modal?.kind === 'wreport' && <ReportComposer s={s} onClose={() => setModal(null)} onDone={reload} />}
      {modal?.kind === 'donate-pick' && (
        <Modal title="Задонатити за контент" onClose={() => setModal(null)}>
          <p className="mu sm pick-hint">Оберіть, куди піде донат за цей контент:</p>
          <div className="picklist">
            {s.goals.filter((g) => !g.closed).map((g) => (
              <button key={`g${g.id}`} className="pick-row" onClick={() => setModal({ kind: 'donate', target: { type: 'goal', goal: g }, content: modal.content })}>
                <span className="pick-ico">🎯</span>
                <span className="pick-txt"><b>{g.title}</b><span className="mu xs">{money(g.raised)} з {money(g.target)}</span></span>
                <span className="pick-go">Обрати</span>
              </button>
            ))}
            {s.fun.map((f) => (
              <button key={`f${f.id}`} className="pick-row" onClick={() => setModal({ kind: 'donate', target: { type: 'fun', item: f }, content: modal.content })}>
                <span className="pick-ico">{f.emoji}</span>
                <span className="pick-txt"><b>{f.title}</b><span className="mu xs">{money(f.price)}</span></span>
                <span className="pick-go">Обрати</span>
              </button>
            ))}
            <button className="pick-row" onClick={() => setModal({ kind: 'donate', target: { type: 'free' }, content: modal.content })}>
              <span className="pick-ico">💛</span>
              <span className="pick-txt"><b>На вільні потреби</b><span className="mu xs">Найпотрібніше підрозділу зараз</span></span>
              <span className="pick-go">Обрати</span>
            </button>
          </div>
        </Modal>
      )}
      {modal?.kind === 'trust' && (
        <Modal title={`Рейтинг довіри · ${s.callsign}`} onClose={() => setModal(null)}>
          <div className="row"><TrustRing v={s.trust.score} size={72} /><div><b>{tlabel(s.trust.score)}</b><div className="mu sm">Оновлюється на основі дій військового та спільноти</div></div></div>
          <TrustBars parts={s.trust.parts} />
          <div className="note">Рейтинг знижується, якщо збір закрито без звіту довше ніж 14 днів або спільнота надсилає обґрунтовані скарги.</div>
          <Link className="btn wide" href="/trust">Як це працює</Link>
        </Modal>
      )}
      {modal?.kind === 'soc' && (
        <Modal title={SOC[modal.net].n} onClose={() => setModal(null)}>
          {s.followers[modal.net] ? (
            <>
              <div className="row"><span className={`sbadge ${modal.net}`}>{SOC[modal.net].i}</span><div><b>{k(s.followers[modal.net])} підписників</b><div className="mu sm">✓ акаунт підтверджено через OAuth</div></div></div>
              <div className="igg">{vis.filter((i) => i.network === modal.net && i.type !== 'tweet').slice(0, 6).map((i) => <Media key={i.id} i={i} mode="sq" onOpen={() => setModal({ kind: 'social', item: i })} />)}</div>
            </>
          ) : <p className="mu">Акаунт не підключено.</p>}
        </Modal>
      )}
      {modal?.kind === 'social' && (
        <Modal title={`${SOC[modal.item.network].n} · ${typeLabel(modal.item)}`} onClose={() => setModal(null)}>
          {modal.item.embedUrl && modal.item.type !== 'tweet'
            ? <iframe className="embed" src={modal.item.embedUrl} allow="encrypted-media; fullscreen" loading="lazy" title={modal.item.caption ?? 'Публікація'} />
            : modal.item.type === 'tweet' ? <p style={{ fontSize: 18 }}>{modal.item.caption}</p>
            : <Media i={modal.item} mode="feed" onOpen={() => {}} />}
          {modal.item.type !== 'tweet' && <p>{modal.item.caption}</p>}
          <div className="pills"><span className="pill">{modal.item.type === 'reel' ? `▶ ${k(modal.item.metric)} переглядів` : `♡ ${k(modal.item.metric)}`}</span><span className="pill">{ago(modal.item.publishedAt)}</span></div>
          {s.fun[0] && <button className="btn pri wide" onClick={() => thank({ type: 'social', id: modal.item.id })}>{s.fun[0].emoji} Подякувати за контент · ₴{Math.round(s.fun[0].price / 100)}</button>}
          {modal.item.permalink && <a className="btn wide" href={modal.item.permalink} target="_blank" rel="noopener noreferrer">Відкрити в {SOC[modal.item.network].n} ↗</a>}
        </Modal>
      )}
    </div>
  );
}
