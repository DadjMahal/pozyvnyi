'use client';
import { confirmDialog } from '../ConfirmDialog';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { ACCENTS, BGS, BLOCKS, DEFAULT_DESIGN, FONTS, PRESETS, SHAPES, THEMES, accentOf, bgStyle, normalizeBlocks } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { BgId, BlockId, Design, FontId, Me, ShapeId, ThemeId } from '@/lib/types';
import ProfileView from '../profile/ProfileView';
import MediaCard from './MediaCard';

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
const STATUS = { idle: '', saving: ' · зберігаємо…', saved: ' · збережено ✓', error: ' · не збережено ✕' } as const;

export default function DesignStudio({ me, onSaved, onMedia }: { me: Me; onSaved: (d: Design) => void; onMedia: () => unknown }) {
  const toast = useToast();
  const [d, setD] = useState<Design>(() => ({ ...me.design, blocks: normalizeBlocks(me.design.blocks) }));
  const [drag, setDrag] = useState<BlockId | null>(null);
  const [over, setOver] = useState<BlockId | null>(null);
  const [status, setStatus] = useState<keyof typeof STATUS>('idle');
  const [pv, setPv] = useState(false); // мобільний: превʼю на весь екран
  const saved = useRef(JSON.stringify(me.design));
  const latest = useRef(d);
  const seq = useRef(0);
  latest.current = d;

  const save = useCallback(async (next: Design) => {
    const n = ++seq.current, json = JSON.stringify(next);
    try {
      await api('/me/design', { method: 'PUT', json: next, keepalive: true });
      saved.current = json;
      if (n === seq.current) { setStatus('saved'); onSaved(next); } // застарілі відповіді не перетирають новіший стан
    } catch (e) { if (n === seq.current) { setStatus('error'); toast((e as Error).message); } }
  }, [onSaved, toast]);

  // автозбереження з паузою 500 мс; превʼю оновлюється миттєво
  useEffect(() => {
    if (JSON.stringify(d) === saved.current) return;
    setStatus('saving');
    const t = setTimeout(() => save(d), 500);
    return () => clearTimeout(t);
  }, [d, save]);
  const saveRef = useRef(save);
  saveRef.current = save;
  // пішли зі сторінки раніше, ніж спрацювала пауза — дозберігаємо останню версію
  useEffect(() => () => { if (JSON.stringify(latest.current) !== saved.current) void saveRef.current(latest.current); }, []);

  const set = (patch: Partial<Design>) => setD((x) => ({ ...x, ...patch }));
  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= d.blocks.length) return;
    const b = [...d.blocks];
    b.splice(to, 0, ...b.splice(from, 1));
    set({ blocks: b });
  };
  const idx = (id: BlockId) => d.blocks.findIndex((x) => x.id === id);

  const t = THEMES[d.theme] ?? THEMES.olive;
  const ac = accentOf(d);
  const preview = useMemo(() => ({ ...me, design: d }), [me, d]);
  // блок увімкнено, але показувати нічого — підказуємо, чому його немає у превʼю
  const empty: Partial<Record<BlockId, boolean>> = useMemo(() => {
    const vis = me.social.filter((i) => !i.hidden);
    return {
      socials: me.followers.ig + me.followers.tt + me.followers.x + (me.followers.fb ?? 0) === 0, fun: !me.fun.length, goals: !me.goals.length, links: !me.links.length,
      supporters: !me.supporters.length, reports: !me.reports.length, feed: !me.posts.length && !vis.length,
      stream: !me.stream, ig: !vis.some((i) => i.network === 'ig'), x: !vis.some((i) => i.network === 'x'),
    };
  }, [me]);

  return (
    <div className={`dz ${pv ? 'show-pv' : ''}`}>
      <div className="dz-ctl">
        <MediaCard me={me} kinds={['avatar', 'backdrop', 'share']} title="Фото профілю" onDone={onMedia} />
        <div className="card pad"><span className="mono">Готові стилі · один дотик</span>
          <div className="presets">{PRESETS.map(([n, p]) => {
            const pt = THEMES[p.theme], f = FONTS[p.font];
            const on = !d.accent && d.theme === p.theme && d.bg === p.bg && d.font === p.font && d.shape === p.shape;
            return (
              <button key={n} className={`pre ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set({ ...p, accent: '' })}>
                <div className="pz" style={bgStyle(pt, p.bg, pt.ac)}><b style={{ color: pt.tx, fontFamily: f.h, textTransform: f.ht as 'none' }}>{me.callsign}</b><i style={{ background: pt.ac, borderRadius: SHAPES[p.shape][1] }} /></div>
                <span className="nm">{n}</span>
              </button>
            );
          })}</div>
        </div>
        <div className="card pad"><span className="mono">Палітра</span>
          <div className="themes">{keys(THEMES).map((key: ThemeId) => (
            <button key={key} className={`chipsw ${d.theme === key ? 'on' : ''}`} aria-pressed={d.theme === key} onClick={() => set({ theme: key })}>
              <span><i style={{ background: THEMES[key].bg }} /><i style={{ background: THEMES[key].p2 }} /><i style={{ background: THEMES[key].ac }} /></span>{THEMES[key].n}
            </button>
          ))}</div>
          <span className="mono">Акцентний колір</span>
          <div className="dots">
            <button className={`chip ${d.accent ? '' : 'on'}`} onClick={() => set({ accent: '' })}>Як у палітрі</button>
            {ACCENTS.map((c) => <button key={c} className={`dot ${d.accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ accent: c })} title={c} aria-label={`Акцент ${c}`} />)}
            <label className={`pick ${d.accent && !ACCENTS.includes(d.accent) ? 'on' : ''}`} title="Свій колір" style={d.accent && !ACCENTS.includes(d.accent) ? { background: d.accent } : undefined}>+<input type="color" value={ac} onChange={(e) => set({ accent: e.target.value })} /></label>
          </div>
        </div>
        <div className="card pad"><span className="mono">Фон сторінки</span>
          {!me.coverUrl && <div className="bgs">{keys(BGS).map((key: BgId) => <button key={key} className={`bg-sw ${d.bg === key ? 'on' : ''}`} aria-pressed={d.bg === key} onClick={() => set({ bg: key })}><span style={bgStyle(t, key, ac)} />{BGS[key]}</button>)}</div>}
          <MediaCard me={me} kinds={['cover']} compact onDone={onMedia} />
          <p className="mu xs">{me.coverUrl ? 'Фоном є обкладинка. Щоб повернути візерунки — видаліть її (✕).' : 'Або завантажте обкладинку — вона стане фоном замість візерунка.'}</p>
        </div>
        <div className="card pad"><span className="mono">Типографіка</span>
          <div className="fonts">{keys(FONTS).map((key: FontId) => <button key={key} className={`ft ${d.font === key ? 'on' : ''}`} aria-pressed={d.font === key} onClick={() => set({ font: key })}><b style={{ fontFamily: FONTS[key].h, textTransform: FONTS[key].ht as 'none' }}>Аа {me.callsign}</b><span>{FONTS[key].n}</span></button>)}</div>
          <span className="mono">Форма кнопок і карток</span>
          <div className="seg">{keys(SHAPES).map((key: ShapeId) => <button key={key} className={d.shape === key ? 'on' : ''} onClick={() => set({ shape: key })}>{SHAPES[key][0]}</button>)}</div>
        </div>
        <div className="card pad"><span className="mono">Блоки сторінки · перетягніть або ↑↓</span>
          <div>{d.blocks.map((b, i) => (
            <div key={b.id} draggable
              className={`blk ${b.on ? '' : 'off'} ${drag === b.id ? 'drag' : ''} ${over === b.id && drag !== b.id ? 'over' : ''}`}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDrag(b.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
              onDragOver={(e) => { e.preventDefault(); setOver(b.id); }} onDrop={(e) => { e.preventDefault(); if (drag) reorder(idx(drag), i); setOver(null); }}>
              <span className="grip" aria-hidden>⋮⋮</span>
              <span className="grow sm">{BLOCKS[b.id]}{b.on && empty[b.id] && <span className="mu xs"> · поки порожній, на сторінці не видно</span>}</span>
              <button onClick={() => reorder(i, i - 1)} disabled={i === 0} aria-label="Вище">↑</button>
              <button onClick={() => reorder(i, i + 1)} disabled={i === d.blocks.length - 1} aria-label="Нижче">↓</button>
              <button className={b.on ? 'eye on' : 'eye'} aria-pressed={b.on} title={b.on ? 'Сховати блок' : 'Показати блок'} onClick={() => set({ blocks: d.blocks.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)) })}>{b.on ? '👁' : '—'}</button>
            </div>
          ))}</div>
          <p className="mu xs">Шапка (аватар, позивний, кнопка «Написати») завжди зверху.</p>
        </div>
        <button className="btn" disabled={JSON.stringify(d) === JSON.stringify(DEFAULT_DESIGN)} onClick={() => { void confirmDialog('Скинути дизайн до стандартного?', 'Скинути').then((ok) => { if (ok) setD(DEFAULT_DESIGN); }); }}>Скинути до стандартного</button>
      </div>
      <div className="dz-pv">
        <div className="phone"><div className="notch" /><div className="pvin"><ProfileView initial={preview} preview /></div></div>
        <div className="mono c" role="status">Живий перегляд{STATUS[status]}</div>
        <button className="btn pv-close" onClick={() => setPv(false)}>← До налаштувань</button>
      </div>
      <button className="btn pri pv-open" onClick={() => setPv(true)}>👁 Перегляд{STATUS[status]}</button>
    </div>
  );
}
