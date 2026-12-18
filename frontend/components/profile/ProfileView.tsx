'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini, k, tlabel } from '@/lib/format';
import { BT, SOC, themeStyle } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { BlockId, Net, SocialItem, Soldier } from '@/lib/types';
import DonateModal, { type ContentRef, type DonateTarget } from '../DonateModal';
import Modal from '../Modal';
import { TrustBars, TrustRing, VBadge } from '../Trust';
import { Img } from '../ui';
import { PostComposer, ReportComposer } from './Composer';
import OwnerChecklist from './OwnerChecklist';
import { GoalCard, Media, PostCard, ReportCard, SocialCard, typeLabel } from './parts';

type ModalState =
  | { kind: 'donate'; target: DonateTarget; content?: ContentRef }
  | { kind: 'donate-pick'; content?: ContentRef }
  | { kind: 'trust' } | { kind: 'soc'; net: Net } | { kind: 'social'; item: SocialItem }
  | { kind: 'wpost' } | { kind: 'wreport' } | null;

const pinSort = (a: { pinned?: boolean; at?: string | null }, b: { pinned?: boolean; at?: string | null }) =>
  Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime();

/** Сторінка військового: одна для гостя, донатера і власника (власник бачить керування прямо тут). */
export default function ProfileView({ initial, preview = false, welcome = false }: { initial: Soldier; preview?: boolean; welcome?: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [modal, setModal] = useState<ModalState>(null);
  const [ff, setFf] = useState<'all' | 'site' | Net>('all');
  const [more, setMore] = useState(false);
  const [fab, setFab] = useState(false);

  useEffect(() => setS(initial), [initial]);
  const reload = useCallback(() => { api<Soldier>(`/soldiers/${initial.slug}`).then(setS).catch(() => {}); }, [initial.slug]);
  useEffect(() => { if (!preview && user) reload(); }, [user, preview, reload]);

  const own = !preview && !!user?.soldier && user.soldier.slug === s.slug;
  const vis = useMemo(() => s.social.filter((i) => !i.hidden), [s.social]);
  const close = () => setModal(null);
  const thank = (content: ContentRef) => setModal({ kind: 'donate-pick', content });

  const needAuth = () => toast('Увійдіть, щоб виконати дію', 'info');
  const openChat = () => {
    if (!user) return needAuth();
    window.dispatchEvent(new CustomEvent('pz:open-chat', { detail: { slug: s.slug } }));
  };
  const openInbox = () => window.dispatchEvent(new CustomEvent('pz:open-chat', { detail: {} }));

  async function like(id: number) {
    if (!user) return needAuth();
    const r = await api<{ liked: boolean; likes: number }>(`/posts/${id}/like`, { method: 'POST' });
    setS((x) => ({ ...x, posts: x.posts.map((p) => (p.id === id ? { ...p, liked: r.liked, likes: r.likes } : p)) }));
  }
  async function confirm(id: number) {
    if (!user) return needAuth();
    const r = await api<{ confirmations: number }>(`/reports/${id}/confirm`, { method: 'POST' });
    setS((x) => ({ ...x, reports: x.reports.map((p) => (p.id === id ? { ...p, confirmed: true, confirmations: r.confirmations } : p)) }));
    toast('Дякуємо! Ваше підтвердження враховано в рейтингу', 'ok');
  }
  async function removePost(id: number) {
    if (!window.confirm('Видалити цей пост?')) return;
    try { await api(`/me/posts/${id}`, { method: 'DELETE' }); toast('Пост видалено', 'ok'); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
  }
  function share() {
    const url = `${window.location.origin}/${s.slug}`;
    navigator.clipboard?.writeText(url).then(() => toast('Посилання скопійовано', 'ok'), () => toast(url, 'info'));
  }

  const tot = s.followers.ig + s.followers.tt + s.followers.x;

  const blocks: Record<BlockId, () => ReactNode> = {
    trust: () => (
      <button className="card trustbox" onClick={() => setModal({ kind: 'trust' })}>
        <TrustRing v={s.trust.score} />
        <div className="grow"><span className="mono">Рейтинг довіри</span><div style={{ fontWeight: 800, fontSize: 17 }}>{tlabel(s.trust.score)}</div><div className="mu xs">{s.trust.reports} звіт(ів) · {s.trust.confirmations} підтверджень донатерів</div></div>
        <span className="mu">→</span>
      </button>
    ),
    socials: () => tot > 0 && (
      <>
        <div className="soc">{(['ig', 'tt', 'x'] as Net[]).map((n) => <button key={n} onClick={() => setModal({ kind: 'soc', net: n })}><span className="mono">{SOC[n].n}</span><b>{s.followers[n] ? k(s.followers[n]) : '—'}</b></button>)}</div>
        <div className="mono c" style={{ marginTop: 8 }}>Сукупна аудиторія · {k(tot)}</div>
      </>
    ),
    fun: () => s.fun.length > 0 && (
      <div className="fun">{s.fun.map((f) => <button key={f.id} className="fi" onClick={() => setModal({ kind: 'donate', target: { type: 'fun', item: f } })}><span className="em">{f.emoji}</span><b>{f.title}</b><span className="mono">₴{Math.round(f.price / 100)}</span></button>)}</div>
    ),
    goals: () => s.goals.length > 0 && s.goals.map((g) => <GoalCard key={g.id} g={g} onDonate={() => setModal({ kind: 'donate', target: { type: 'goal', goal: g } })} />),
    reels: () => {
      const r = vis.filter((i) => i.type === 'reel').sort(pinSort);
      return r.length > 0 && <div className="reels">{r.map((i) => <Media key={i.id} i={i} mode="tile" onOpen={() => setModal({ kind: 'social', item: i })} />)}</div>;
    },
    links: () => s.links.length > 0 && s.links.map((l) => <a key={l.id} className="lnk" href={l.url} target="_blank" rel="noopener noreferrer"><span>{l.emoji || '🔗'}</span><b>{l.title}</b><span className="mu">↗</span></a>),
    supporters: () => s.supporters.length > 0 && <div className="feed">{s.supporters.slice(0, 6).map((x, i) => <div key={i}><span>{x.name}</span><span className="mu">{x.label}</span></div>)}</div>,
    ig: () => {
      const r = vis.filter((i) => i.network === 'ig').slice(0, 9);
      return r.length > 0 && <div className="igg">{r.map((i) => <Media key={i.id} i={i} mode="sq" onOpen={() => setModal({ kind: 'social', item: i })} />)}</div>;
    },
    x: () => {
      const r = vis.filter((i) => i.network === 'x').slice(0, 3);
      return r.length > 0 && r.map((i) => <SocialCard key={i.id} i={i} onOpen={() => setModal({ kind: 'social', item: i })} />);
    },
    feed: () => {
      if (!s.posts.length && !vis.length) return null;
      const nets = (['ig', 'tt', 'x'] as Net[]).filter((n) => vis.some((i) => i.network === n));
      const all = [
        ...s.posts.map((p) => ({ key: `p${p.id}`, src: 'site' as 'site' | Net, at: p.createdAt, pinned: false,
          node: <PostCard key={`p${p.id}`} name={s.callsign} p={p} onLike={() => like(p.id)} onThank={() => thank({ type: 'post', id: p.id })} onDelete={own ? () => removePost(p.id) : undefined} /> })),
        ...vis.map((i) => ({ key: `s${i.id}`, src: i.network as 'site' | Net, at: i.publishedAt, pinned: i.pinned,
          node: <SocialCard key={`s${i.id}`} i={i} onOpen={() => setModal({ kind: 'social', item: i })} onThank={() => thank({ type: 'social', id: i.id })} /> })),
      ].filter((x) => ff === 'all' || x.src === ff).sort(pinSort);
      const lim = more ? 60 : 5;
      return (
        <>
          <div className="chips" style={{ marginBottom: 10 }} role="tablist" aria-label="Фільтр стрічки">
            {([['all', 'Усе'], ['site', 'На сайті'], ...nets.map((n) => [n, SOC[n].n])] as [typeof ff, string][]).map(([v, n]) => (
              <button key={v} role="tab" aria-selected={ff === v} className={`chip ${ff === v ? 'on' : ''}`} onClick={() => { setFf(v); setMore(false); }}>{n}</button>
            ))}
          </div>
          {all.length ? all.slice(0, lim).map((x) => x.node) : <div className="card empty mu">Поки порожньо</div>}
          {all.length > lim && <button className="btn wide" onClick={() => setMore(true)}>Показати ще {all.length - lim}</button>}
        </>
      );
    },
    reports: () => s.reports.length > 0 && s.reports.map((r) => <ReportCard key={r.id} r={r} onConfirm={() => confirm(r.id)} />),
  };

  let n = 0;
  const rendered = s.design.blocks.filter((b) => b.on).map((b) => {
    const node = blocks[b.id]?.();
    if (!node) return null;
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

  // обкладинка = фон сторінки; стандартні стилі фону знімаємо, щоб не перебивали її
  const baseStyle = themeStyle(s.design);
  const pageStyle = s.coverUrl
    ? { ...baseStyle, background: `var(--bg) url(${s.coverUrl}) center / cover no-repeat ${preview ? 'scroll' : 'fixed'}`, backgroundSize: undefined, backgroundPosition: undefined, backgroundRepeat: undefined, backgroundAttachment: undefined, backgroundColor: undefined, backgroundImage: undefined }
    : baseStyle;

  return (
    <div className={`pg shape-${s.design.shape}`} style={pageStyle}>
      <div className="page">
        <div className="cover tac" style={s.backdropUrl ? { backgroundImage: `linear-gradient(rgba(6,8,4,.45), rgba(6,8,4,.55)), url(${s.backdropUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
          <span className="mono">pozyvnyi.ua/{s.slug}</span>
          <button className="icon" onClick={share}>⧉ Поділитись</button>
        </div>
        <div className="head">
          <div className="avwrap">
            <div className="av xl">{s.avatarUrl ? <Img src={s.avatarUrl} alt={s.callsign} /> : ini(s.callsign)}</div>
          </div>
          <h1>{s.callsign}</h1>
          <VBadge status={s.status} />
          {s.roleTitle ? <div className="mu sm">{s.roleTitle}</div> : null}
          {(s.front || s.unit) ? <div className="mono">◉ {s.front || s.unit}{s.since ? ` · з ${s.since}` : ''}</div> : null}
          {s.bio && <p className="bio">{s.bio}</p>}
          {!preview && (
            <div className="row wrapx ctas">
              {own ? (<>
                <button className="btn pri sm" onClick={() => setModal({ kind: 'wpost' })}>＋ Пост</button>
                <button className="btn sm" onClick={() => setModal({ kind: 'wreport' })}>📋 Звіт</button>
                <button className="btn sm" onClick={openInbox}>💬 Чати</button>
                <Link className="btn sm" href="/cabinet?tab=design">🎨 Налаштувати</Link>
              </>) : (
                <button className="btn pri sm" onClick={openChat}>💬 Написати</button>
              )}
            </div>
          )}
        </div>

        {own && <OwnerChecklist s={s} welcome={welcome} onPost={() => setModal({ kind: 'wpost' })} />}
        {s.status !== 'verified' && !preview && <div className="alert" style={{ marginTop: 16 }}>◷ Профіль ще проходить верифікацію. Донатити можна, але рейтинг довіри поки низький.</div>}
        {rendered}

        <section>
          <div className="sh"><span className="mono">[ СТРІМИ ]</span><span className="mu sm">військові в live</span></div>
          <div className="card empty tac" style={{ padding: 26 }}>
            <div style={{ fontSize: 34 }}>🎥</div>
            <b>Скоро</b>
            <div className="mu sm">Стріми з фронту — у наступному релізі. Оверлей і QR уже є в <Link href="/streamkit/">Stream Kit</Link>.</div>
          </div>
        </section>
      </div>

      {own && (
        <div className="mfabwrap">
          <div className={`mfab ${fab ? 'open' : ''}`}>
            <button className="btn pri" onClick={() => { setFab(false); setModal({ kind: 'wpost' }); }}>＋ Пост</button>
            <button className="btn" onClick={() => { setFab(false); setModal({ kind: 'wreport' }); }}>📋 Звіт</button>
          </div>
          <button className="mfab-toggle" aria-expanded={fab} aria-label="Додати контент" onClick={() => setFab(!fab)}>{fab ? '✕' : '＋'}</button>
        </div>
      )}

      {modal?.kind === 'donate' && <DonateModal soldier={s} target={modal.target} content={modal.content} onClose={close} onDone={reload} />}
      {modal?.kind === 'wpost' && <PostComposer s={s} onClose={close} onDone={reload} />}
      {modal?.kind === 'wreport' && <ReportComposer s={s} onClose={close} onDone={reload} />}
      {modal?.kind === 'donate-pick' && (
        <Modal title="Задонатити за контент" onClose={close}>
          <p className="mu sm">Оберіть, на що саме піде донат:</p>
          {s.goals.filter((g) => !g.closed).map((g) => (
            <button key={`g${g.id}`} className="srow pick" onClick={() => setModal({ kind: 'donate', target: { type: 'goal', goal: g }, content: modal.content })}>
              <span className="grow"><b className="sm">🎯 {g.title}</b><span className="mu xs">{k(g.raised / 100)} з {k(g.target / 100)} ₴</span></span><span className="btn sm">Обрати</span>
            </button>
          ))}
          {s.fun.map((f) => (
            <button key={`f${f.id}`} className="srow pick" onClick={() => setModal({ kind: 'donate', target: { type: 'fun', item: f }, content: modal.content })}>
              <span className="grow"><b className="sm">{f.emoji} {f.title}</b><span className="mu xs">₴{Math.round(f.price / 100)}</span></span><span className="btn sm">Обрати</span>
            </button>
          ))}
          <button className="srow pick" onClick={() => setModal({ kind: 'donate', target: { type: 'free' }, content: modal.content })}>
            <span className="grow"><b className="sm">💛 На вільні потреби</b><span className="mu xs">найпотрібніше підрозділу зараз</span></span><span className="btn sm">Обрати</span>
          </button>
        </Modal>
      )}
      {modal?.kind === 'trust' && (
        <Modal title={`Рейтинг довіри · ${s.callsign}`} onClose={close}>
          <div className="row"><TrustRing v={s.trust.score} size={72} /><div><b>{tlabel(s.trust.score)}</b><div className="mu sm">Оновлюється на основі дій військового та спільноти</div></div></div>
          <TrustBars parts={s.trust.parts} />
          <div className="note">Рейтинг знижується, якщо збір закрито без звіту довше ніж 14 днів або спільнота надсилає обґрунтовані скарги.</div>
          <Link className="btn wide" href="/trust">Як це працює</Link>
        </Modal>
      )}
      {modal?.kind === 'soc' && (
        <Modal title={SOC[modal.net].n} onClose={close}>
          {s.followers[modal.net] ? (
            <>
              <div className="row"><span className={`sbadge ${modal.net}`}>{SOC[modal.net].i}</span><div><b>{k(s.followers[modal.net])} підписників</b><div className="mu sm">✓ акаунт підтверджено через OAuth</div></div></div>
              <div className="igg">{vis.filter((i) => i.network === modal.net && i.type !== 'tweet').slice(0, 6).map((i) => <Media key={i.id} i={i} mode="sq" onOpen={() => setModal({ kind: 'social', item: i })} />)}</div>
            </>
          ) : <p className="mu">Акаунт не підключено.</p>}
        </Modal>
      )}
      {modal?.kind === 'social' && (
        <Modal title={`${SOC[modal.item.network].n} · ${typeLabel(modal.item)}`} onClose={close} wide>
          {modal.item.embedUrl && modal.item.type !== 'tweet'
            ? <iframe className="embed" src={modal.item.embedUrl} allow="encrypted-media; fullscreen" title="Публікація" loading="lazy" />
            : modal.item.type === 'tweet' ? <p style={{ fontSize: 18 }}>{modal.item.caption}</p>
            : <Media i={modal.item} mode="feed" onOpen={() => {}} />}
          {modal.item.type !== 'tweet' && modal.item.caption && <p>{modal.item.caption}</p>}
          <div className="pills"><span className="pill">{modal.item.type === 'reel' ? `▶ ${k(modal.item.metric)} переглядів` : `♡ ${k(modal.item.metric)}`}</span><span className="pill">{ago(modal.item.publishedAt)}</span></div>
          {s.fun[0] && <button className="btn pri wide" onClick={() => thank({ type: 'social', id: modal.item.id })}>{s.fun[0].emoji} Подякувати за контент · ₴{Math.round(s.fun[0].price / 100)}</button>}
          {modal.item.permalink && <a className="btn wide" href={modal.item.permalink} target="_blank" rel="noopener noreferrer">Відкрити в {SOC[modal.item.network].n} ↗</a>}
        </Modal>
      )}
    </div>
  );
}
