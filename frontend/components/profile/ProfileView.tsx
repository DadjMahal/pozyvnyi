'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini, k, money, tlabel } from '@/lib/format';
import { BT, SOC, themeStyle } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { BlockId, Net, SocialItem, Soldier } from '@/lib/types';
import ChatModal from '../ChatModal';
import DonateModal, { type ContentRef, type DonateTarget } from '../DonateModal';
import Modal from '../Modal';
import { TrustBars, TrustRing, VBadge } from '../Trust';
import { GoalCard, Media, PostCard, ReportCard, SocialCard, typeLabel } from './parts';
import OwnerChats from './OwnerChats';

type ModalState =
  | { kind: 'donate'; target: DonateTarget; content?: ContentRef }
  | { kind: 'donate-pick'; content?: ContentRef }
  | { kind: 'chat' } | { kind: 'trust' } | { kind: 'soc'; net: Net } | { kind: 'social'; item: SocialItem }
  | { kind: 'wpost' } | { kind: 'wreport' } | null;

const pinSort = (a: { pinned?: boolean; at?: string | null }, b: { pinned?: boolean; at?: string | null }) =>
  Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime();

export default function ProfileView({ initial, preview = false }: { initial: Soldier; preview?: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [modal, setModal] = useState<ModalState>(null);
  const [ff, setFf] = useState<'all' | 'site' | Net>('all');
  const [more, setMore] = useState(false);
  const [postBody, setPostBody] = useState('');
  const [postFiles, setPostFiles] = useState<File[]>([]);
  const [postBusy, setPostBusy] = useState(false);
  const [repFiles, setRepFiles] = useState<{ receipts: File[]; photos: File[] }>({ receipts: [], photos: [] });
  const [mfab, setMfab] = useState(false);
  const [rep, setRep] = useState({ goal_id: '', title: '', body: '', spent: '' });
  const [repBusy, setRepBusy] = useState(false);

  useEffect(() => setS(initial), [initial]);
  const reload = useCallback(() => { api<Soldier>(`/soldiers/${initial.slug}`).then(setS).catch(() => {}); }, [initial.slug]);
  useEffect(() => { if (!preview && user) reload(); }, [user, preview, reload]);

  const own = user?.soldier?.slug === s.slug;
  const vis = useMemo(() => s.social.filter((i) => !i.hidden), [s.social]);
  const thank = (content: ContentRef) => setModal({ kind: 'donate-pick', content });
  const needAuth = () => { toast('Увійдіть, щоб виконати дію'); };

  async function like(id: number) {
    if (!user) return needAuth();
    const r = await api<{ liked: boolean; likes: number }>(`/posts/${id}/like`, { method: 'POST' });
    setS((x) => ({ ...x, posts: x.posts.map((p) => (p.id === id ? { ...p, liked: r.liked, likes: r.likes } : p)) }));
  }
  async function confirm(id: number) {
    if (!user) return needAuth();
    const r = await api<{ confirmations: number }>(`/reports/${id}/confirm`, { method: 'POST' });
    setS((x) => ({ ...x, reports: x.reports.map((p) => (p.id === id ? { ...p, confirmed: true, confirmations: r.confirmations } : p)) }));
    toast('Дякуємо! Ваше підтвердження враховано в рейтингу');
  }
  function share() {
    const url = `${window.location.origin}/${s.slug}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast('Посилання скопійовано: ' + url);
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
      const r = vis.filter((i) => i.type === 'reel').sort((a, b) => pinSort({ pinned: a.pinned, at: a.publishedAt }, { pinned: b.pinned, at: b.publishedAt }));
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
      return r.length > 0 && r.map((i) => <SocialCard key={i.id} s={s} i={i} onOpen={() => setModal({ kind: 'social', item: i })} />);
    },
    feed: () => {
      if (!s.posts.length && !vis.length) return null;
      const nets = (['ig', 'tt', 'x'] as Net[]).filter((n) => vis.some((i) => i.network === n));
      const all = [
        ...s.posts.map((p) => ({ key: `p${p.id}`, src: 'site' as const, at: p.createdAt, pinned: false, node: <PostCard key={`p${p.id}`} s={s} p={p} onLike={() => like(p.id)} onThank={() => thank({ type: 'post', id: p.id })} onDelete={own && !preview ? () => { if (window.confirm('Видалити цей пост?')) api(`/me/posts/${p.id}`, { method: 'DELETE' }).then(() => reload()).catch((e) => toast((e as Error).message)); } : undefined} /> })),
        ...vis.map((i) => ({ key: `s${i.id}`, src: i.network, at: i.publishedAt, pinned: i.pinned, node: <SocialCard key={`s${i.id}`} s={s} i={i} onOpen={() => setModal({ kind: 'social', item: i })} onThank={() => thank({ type: 'social', id: i.id })} /> })),
      ].filter((x) => ff === 'all' || x.src === ff).sort(pinSort);
      const lim = more ? 60 : 5;
      return (
        <>
          <div className="chips" style={{ marginBottom: 10 }}>
            {([['all', 'Усе'], ['site', 'На сайті'], ...nets.map((n) => [n, SOC[n].n])] as [typeof ff, string][]).map(([v, n]) => <button key={v} className={`chip ${ff === v ? 'on' : ''}`} onClick={() => { setFf(v); setMore(false); }}>{n}</button>)}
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

  // обкладинка (cover) = фон сторінки: контент скролиться, фон стоїть на місці (fixed).
  // Важливо: один шорткат background — інакше React-diff «не бачить» змін і патерн затирає обкладинку
  const baseStyle = themeStyle(s.design);
  // при обкладинці — лише шорткат background: стрипаємо довгі ключі (backgroundSize тощо),
  // які інакше перебивають обкладинку (React-diff не перевстановлює незмінені)
  const pageStyle = s.coverUrl
    ? { ...baseStyle, background: `var(--bg) url(${s.coverUrl}) center / cover no-repeat fixed`, backgroundSize: undefined, backgroundPosition: undefined, backgroundRepeat: undefined, backgroundAttachment: undefined, backgroundColor: undefined, backgroundImage: undefined }
    : baseStyle;

  return (
    <div className={`pg shape-${s.design.shape}`} style={pageStyle}>
      <div className="page">
        {/* підложка (backdrop) = фон прямокутної смужки з адресою і кнопкою «Поділитись» */}
        <div className="cover tac" style={s.backdropUrl ? { backgroundImage: `linear-gradient(rgba(6,8,4,.45), rgba(6,8,4,.55)), url(${s.backdropUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
          <span className="mono">pozyvnyi.ua/{s.slug}</span><button className="icon" onClick={share}>⧉ Поділитись</button>
        </div>
        <div className="head">
          <div className="avwrap">
            <div className="av xl">{s.avatarUrl ? <img src={s.avatarUrl} alt={s.callsign} /> : ini(s.callsign)}</div>
          </div>
          <h1>{s.callsign}</h1>
          <VBadge status={s.status} />
          {s.roleTitle ? <div className="mu sm">{s.roleTitle}</div> : null}
          {(s.front || s.unit) ? <div className="mono">◉ {s.front || s.unit}{s.since ? ` · з ${s.since}` : ''}</div> : null}
          {s.bio && <p className="bio">{s.bio}</p>}
          <div className="row wrapx" style={{ justifyContent: 'center', marginTop: 6 }}>
            {own && !preview && <>
              <button className="btn pri sm" onClick={() => setModal({ kind: 'wpost' })}>＋ Пост</button>
              <button className="btn sm" onClick={() => setModal({ kind: 'wreport' })}>📋 Звіт</button>
              <a className="btn sm" href={`/streamkit/${s.slug}`}>🎬 Стрім-кіт</a>
              <a className="btn sm" href="/cabinet?tab=design">🎨 Налаштувати</a>
            </>}
            {!own && <button className="btn pri sm" onClick={() => window.dispatchEvent(new CustomEvent('pz:open-chat', { detail: { slug: s.slug, callsign: s.callsign } }))}>💬 Написати</button>}
            {!own && <a className="btn sm" href="/cabinet?tab=design" style={{ display: 'none' }}>#</a>}
          </div>
        </div>
        {s.status !== 'verified' && <div className="alert" style={{ marginTop: 16 }}>◷ Профіль ще проходить верифікацію. Донатити можна, але рейтинг довіри поки низький.</div>}
        {rendered}

        {own && !preview && (
          <section>
            <div className="sh"><span className="mono">[ ЧАТИ ]</span><span className="mu sm">листування з позивними</span></div>
            <div className="card pad"><OwnerChats /></div>
          </section>
        )}

        {own && !preview && (
          <>
            <button className="mfab-toggle" onClick={() => setMfab(!mfab)} title="Додати контент">{mfab ? '✕' : '＋'}</button>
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

      {modal?.kind === 'donate' && <DonateModal soldier={s} target={modal.target} content={modal.content} onClose={() => setModal(null)} onDone={reload} />}
      {modal?.kind === 'chat' && <ChatModal soldier={s} onClose={() => setModal(null)} />}
      {modal?.kind === 'wpost' && (
        <Modal title={`Новий пост · ${s.callsign}`} onClose={() => setModal(null)}>
          <label>Що відбувається?
            <textarea rows={6} maxLength={3000} value={postBody} onChange={(e) => setPostBody(e.target.value)} placeholder="Пост з фронту — без географії і номерів частин…" />
          </label>
          <label style={{ marginTop: 10 }}>📷 Фото / відео (до 6, як в інстаграмі)
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4"
              onChange={(e) => { setPostFiles([...(e.target.files ?? [])].slice(0, 6)); e.target.value = ''; }} />
          </label>
          {postFiles.length > 0 && (
            <div className="thumbs">
              {postFiles.map((f, i) => (
                <span key={i} className="pvthumb">
                  {f.type.startsWith('video') ? <video src={URL.createObjectURL(f)} muted /> : <img src={URL.createObjectURL(f)} alt="" />}
                  <button className="x" onClick={() => setPostFiles(postFiles.filter((_, j) => j !== i))}>✕</button>
                </span>
              ))}
            </div>
          )}
          <button className="btn pri wide" style={{ marginTop: 10 }} disabled={postBusy || (postBody.trim().length < 3 && !postFiles.length)}
            onClick={async () => {
              setPostBusy(true);
              try {
                const fd = new FormData();
                fd.append('body', postBody);
                postFiles.forEach((f) => fd.append('media[]', f));
                await api('/me/posts', { method: 'POST', form: fd });
                setPostBody(''); setPostFiles([]); setModal(null); reload(); toast('Пост опубліковано');
              } catch (e) { toast((e as Error).message); } finally { setPostBusy(false); }
            }}>{postBusy ? 'Публікуємо…' : 'Опублікувати'}</button>
          <p className="mu xs">Гео і метадані з фото/відео стираються автоматично (безпека).</p>
        </Modal>
      )}
      {modal?.kind === 'donate-pick' && (
        <Modal title="Задонатити за контент" onClose={() => setModal(null)}>
          <p className="mu sm">Оберіть, на що саме піде донат:</p>
          {s.goals.filter((g) => !g.closed).map((g) => (
            <button key={g.id} className="srow tac" style={{ width: '100%', textAlign: 'left', marginBottom: 6 }}
              onClick={() => setModal({ kind: 'donate', target: { type: 'goal', goal: g }, content: modal.content })}>
              <span className="grow"><b className="sm">🎯 {g.title}</b><div className="mu xs">{money(g.raised)} з {money(g.target)}</div></span><span className="btn sm">Обрати</span>
            </button>
          ))}
          {s.fun.map((f) => (
            <button key={f.id} className="srow tac" style={{ width: '100%', textAlign: 'left', marginBottom: 6 }}
              onClick={() => setModal({ kind: 'donate', target: { type: 'fun', item: f }, content: modal.content })}>
              <span className="grow"><b className="sm">{f.emoji} {f.title}</b><div className="mu xs">{money(f.price)}</div></span><span className="btn sm">Обрати</span>
            </button>
          ))}
          <button className="srow tac" style={{ width: '100%', textAlign: 'left', marginBottom: 6 }}
            onClick={() => setModal({ kind: 'donate', target: { type: 'free' }, content: modal.content })}>
            <span className="grow"><b className="sm">💛 На вільні потреби</b><div className="mu xs">найпер urgentніша потреба</div></span><span className="btn sm">Обрати</span>
          </button>
        </Modal>
      )}
      {modal?.kind === 'wreport' && (
        <Modal title={`Звіт · ${s.callsign}`} onClose={() => setModal(null)}>
          <p className="mu sm">Звіт закриває збір і піднімає рейтинг довіри.</p>
          <label>Збір
            <select value={rep.goal_id} onChange={(e) => setRep({ ...rep, goal_id: e.target.value })}>
              <option value="">— оберіть збір —</option>
              {s.goals.map((g) => <option key={g.id} value={g.id}>{g.title} ({money(g.raised)})</option>)}
            </select>
          </label>
          <label>Заголовок<input value={rep.title} maxLength={120} placeholder={"Звіт по збору"} onChange={(e) => setRep({ ...rep, title: e.target.value })} /></label>
          <label>Що куплено — деталі
            <textarea rows={5} maxLength={5000} value={rep.body} onChange={(e) => setRep({ ...rep, body: e.target.value })} placeholder="Деталі: що, де, за скільки…" />
          </label>
          <label>Витрачено (₴)<input type="number" min={0} value={rep.spent} onChange={(e) => setRep({ ...rep, spent: e.target.value })} /></label>
          <label>🧾 Чеки (jpg/png/pdf, до 10)
            <input type="file" multiple accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => { setRepFiles({ ...repFiles, receipts: [...(e.target.files ?? [])].slice(0, 10) }); e.target.value = ''; }} />
          </label>
          <label>📷 Фото товарів (окремо від чеків, до 10)
            <input type="file" multiple accept="image/jpeg,image/png,image/webp"
              onChange={(e) => { setRepFiles({ ...repFiles, photos: [...(e.target.files ?? [])].slice(0, 10) }); e.target.value = ''; }} />
          </label>
          {(repFiles.receipts.length > 0 || repFiles.photos.length > 0) && (
            <p className="sm">Обрано: 🧾 {repFiles.receipts.length} чек(ів), 📷 {repFiles.photos.length} фото</p>
          )}
          <button className="btn pri wide" disabled={repBusy || !rep.goal_id || rep.body.trim().length < 10 || !rep.spent}
            onClick={async () => {
              setRepBusy(true);
              try {
                const fd = new FormData();
                fd.append('goal_id', rep.goal_id);
                if (rep.title) fd.append('title', rep.title);
                fd.append('body', rep.body);
                fd.append('spent', rep.spent);
                repFiles.receipts.forEach((f) => fd.append('receipts[]', f));
                repFiles.photos.forEach((f) => fd.append('photos[]', f));
                await api('/me/reports', { method: 'POST', form: fd });
                setRep({ goal_id: '', title: '', body: '', spent: '' }); setRepFiles({ receipts: [], photos: [] });
                setModal(null); reload(); toast('Звіт опубліковано — довіра зросла');
              } catch (e) { toast((e as Error).message); } finally { setRepBusy(false); }
            }}>{repBusy ? 'Публікуємо…' : 'Опублікувати звіт'}</button>
          <p className="mu xs">Метадані (гео, пристрій) з фото стираються автоматично.</p>
        </Modal>
      )}
      {modal?.kind === 'trust' && (
        <Modal title={`Рейтинг довіри · ${s.callsign}`} onClose={() => setModal(null)}>
          <div className="row"><TrustRing v={s.trust.score} size={72} /><div><b>{tlabel(s.trust.score)}</b><div className="mu sm">Оновлюється на основі дій військового та спільноти</div></div></div>
          <TrustBars parts={s.trust.parts} />
          <div className="note">Рейтинг знижується, якщо збір закрито без звіту довше ніж 14 днів або спільнота надсилає обґрунтовані скарги.</div>
          <a className="btn wide" href="/trust">Як це працює</a>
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
            ? <iframe className="embed" src={modal.item.embedUrl} allow="encrypted-media; fullscreen" title="embed" />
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
