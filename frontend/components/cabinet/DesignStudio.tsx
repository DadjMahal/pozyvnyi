'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { api } from '@/lib/api';
import { ACCENTS, BGS, BLOCKS, FONTS, PRESETS, SHAPES, THEMES, accentOf, bgStyle } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { BgId, Design, FontId, Me, ShapeId, ThemeId } from '@/lib/types';
import Modal from '../Modal';
import ProfileView from '../profile/ProfileView';
import MediaCard from './MediaCard';

const DEFAULT: Design = {
  theme: 'olive', accent: '', bg: 'grid', font: 'modern', shape: 'square',
  blocks: (['trust', 'socials', 'fun', 'goals', 'reels', 'links', 'supporters', 'feed', 'reports', 'ig', 'x'] as const).map((id) => ({ id, on: id !== 'ig' && id !== 'x' })),
};
type SaveState = 'saved' | 'dirty' | 'saving' | 'error';
const samePreset = (d: Design, p: Pick<Design, 'theme' | 'bg' | 'font' | 'shape'>) =>
  d.theme === p.theme && d.bg === p.bg && d.font === p.font && d.shape === p.shape;

/**
 * Дизайн-студія.
 *  - Джерело правди — `cur` (ref): усі зміни йдуть через `commit`, без застарілих замикань.
 *  - Автозбереження: debounce + послідовність (стара відповідь не перетирає нову), явний статус і «повторити».
 *  - Історія змін: «↶ Назад» і Ctrl/⌘+Z.
 *  - Блоки перетягуються пальцем і мишею (pointer events) або кнопками ↑↓.
 *  - Превʼю: праворуч на десктопі, шторкою на телефоні.
 */
export default function DesignStudio({ me, onSaved, onMedia }: { me: Me; onSaved: (d: Design) => void; onMedia?: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Design>(me.design);
  const cur = useRef<Design>(me.design);
  const hist = useRef<Design[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [status, setStatus] = useState<SaveState>('saved');
  const [pvOpen, setPvOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const rows = useRef<Record<string, HTMLDivElement | null>>({});
  const ptr = useRef<{ id: string } | null>(null);
  const seq = useRef(0);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const commit = useCallback((next: Design, track = true) => {
    if (track) { hist.current = [...hist.current.slice(-29), cur.current]; setCanUndo(true); }
    cur.current = next;
    setD(next);
    setStatus('dirty');
  }, []);
  const set = useCallback((patch: Partial<Design>) => commit({ ...cur.current, ...patch }), [commit]);

  const undo = useCallback(() => {
    const prev = hist.current.pop();
    setCanUndo(hist.current.length > 0);
    if (prev) { cur.current = prev; setD(prev); setStatus('dirty'); }
  }, []);

  const save = useCallback(async (design: Design) => {
    const my = ++seq.current;
    setStatus('saving');
    try {
      await api('/me/design', { method: 'PUT', json: design });
      if (my !== seq.current) return; // з'явилась новіша відповідь — її і чекаємо
      onSavedRef.current(design);
      setStatus(cur.current === design ? 'saved' : 'dirty');
    } catch (e) {
      if (my !== seq.current) return;
      setStatus('error');
      toast(`Не збережено: ${(e as Error).message}`, 'err');
    }
  }, [toast]);

  // debounce автозбереження
  useEffect(() => {
    if (status !== 'dirty') return;
    const t = setTimeout(() => save(cur.current), 450);
    return () => clearTimeout(t);
  }, [d, status, save]);

  // Ctrl/⌘+Z поза полями вводу
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); undo(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [undo]);

  const reset = () => {
    if (!window.confirm('Скинути стиль до стандартного? Повернути можна кнопкою «↶ Назад».')) return;
    commit(DEFAULT);
  };

  const move = (i: number, dir: number) => {
    const b = cur.current.blocks;
    const j = i + dir;
    if (j < 0 || j >= b.length) return;
    const nb = [...b];
    [nb[i], nb[j]] = [nb[j], nb[i]];
    set({ blocks: nb });
  };
  const reorder = (id: string, toIndex: number) => {
    const b = [...cur.current.blocks];
    const from = b.findIndex((x) => x.id === id);
    if (from < 0 || from === toIndex) return;
    const [m] = b.splice(from, 1);
    b.splice(toIndex, 0, m);
    set({ blocks: b });
  };

  // перетягування пальцем і мишею: міняємо місцями, коли вказівник перетнув середину сусіднього рядка
  const onGripDown = (e: RPE<HTMLButtonElement>, id: string) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    ptr.current = { id };
    setDragId(id);
  };
  const onGripMove = (e: RPE<HTMLButtonElement>) => {
    const st = ptr.current;
    if (!st) return;
    const blocks = cur.current.blocks;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-blk]');
    const overKey = under?.dataset.blk;
    if (!overKey || overKey === st.id || !under) return;
    const from = blocks.findIndex((b) => b.id === st.id);
    const to = blocks.findIndex((b) => b.id === overKey);
    const r = under.getBoundingClientRect();
    const past = to > from ? e.clientY > r.top + r.height / 2 : e.clientY < r.bottom - r.height / 2;
    setOverId(overKey);
    if (past) reorder(st.id, to);
  };
  const onGripEnd = () => { ptr.current = null; setDragId(null); setOverId(null); };

  const activePreset = PRESETS.findIndex(([, p]) => samePreset(d, p) && !d.accent);
  const t = THEMES[d.theme];
  const ac = accentOf(d);
  const previewSoldier = useMemo(() => ({ ...me, design: d }), [me, d]);

  const statusView: Record<SaveState, [string, string]> = {
    saved: ['✓', 'Збережено'], dirty: ['●', 'Є незбережені зміни'], saving: ['⟳', 'Зберігаємо…'], error: ['!', 'Не збережено'],
  };
  const [sIcon, sText] = statusView[status];

  return (
    <div className="dz">
      <div className="dz-ctl">
        <div className="dz-bar" role="toolbar" aria-label="Дії зі стилем">
          <span className={`dstat ${status}`} role="status" aria-live="polite"><i>{sIcon}</i>{sText}
            {status === 'error' && <button className="lnkbtn" onClick={() => save(cur.current)}>повторити</button>}
          </span>
          <span className="grow" />
          <button className="btn sm" onClick={undo} disabled={!canUndo} title="Скасувати останню зміну (Ctrl/⌘+Z)">↶ Назад</button>
          <button className="btn sm" onClick={reset}>Скинути</button>
        </div>

        <MediaCard me={me} kinds={['avatar', 'backdrop']} title="Аватарка і підложка" onDone={() => onMedia?.()} />

        <section className="card pad"><span className="mono">Готові стилі</span>
          <div className="presets">{PRESETS.map(([n, p], i) => {
            const pt = THEMES[p.theme], f = FONTS[p.font];
            const on = i === activePreset;
            return (
              <button key={n} className={`pre ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => commit({ ...cur.current, ...p, accent: '' })}>
                <div className="pz" style={bgStyle(pt, p.bg, pt.ac)}><b style={{ color: pt.tx, fontFamily: f.h, textTransform: f.ht as 'none' }}>{me.callsign}</b><i style={{ background: pt.ac, borderRadius: SHAPES[p.shape][1] }} /></div>
                <span className="nm">{n}{on && ' ✓'}</span>
              </button>
            );
          })}</div>
        </section>

        <section className="card pad"><span className="mono">Палітра</span>
          <div className="themes">{(Object.keys(THEMES) as ThemeId[]).map((key) => (
            <button key={key} className={`chipsw ${d.theme === key ? 'on' : ''}`} aria-pressed={d.theme === key} onClick={() => set({ theme: key })}>
              <span><i style={{ background: THEMES[key].bg }} /><i style={{ background: THEMES[key].p2 }} /><i style={{ background: THEMES[key].ac }} /></span>{THEMES[key].n}
            </button>
          ))}</div>
        </section>

        <section className="card pad"><span className="mono">Акцент</span>
          <div className="dots">
            {ACCENTS.map((c) => <button key={c} className={`dot ${d.accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ accent: c })} title={c} aria-label={`Акцент ${c}`} aria-pressed={d.accent === c} />)}
            <label className="pick" title="Свій колір" aria-label="Свій колір">+<input type="color" value={ac} onChange={(e) => set({ accent: e.target.value })} /></label>
            <span className="mono hexlbl">{ac}</span>
            <button className={`chip ${d.accent ? '' : 'on'}`} onClick={() => set({ accent: '' })}>Як у палітрі</button>
          </div>
        </section>

        <section className="card pad"><span className="mono">Фон</span>
          {me.coverUrl ? (
            <p className="mu sm">Фон сторінки задано обкладинкою, щоб повернути вибір стандартних фонів приберіть обкладинку.</p>
          ) : (
            <div className="bgs">{(Object.keys(BGS) as BgId[]).map((key) => <button key={key} className={`bg-sw ${d.bg === key ? 'on' : ''}`} aria-pressed={d.bg === key} onClick={() => set({ bg: key })}><span style={bgStyle(t, key, ac)} />{BGS[key]}</button>)}</div>
          )}
          <MediaCard me={me} kinds={['cover']} title="" compact onDone={() => onMedia?.()} />
        </section>

        <section className="card pad"><span className="mono">Шрифт</span>
          <div className="fonts">{(Object.keys(FONTS) as FontId[]).map((key) => <button key={key} className={`ft ${d.font === key ? 'on' : ''}`} aria-pressed={d.font === key} onClick={() => set({ font: key })}><b style={{ fontFamily: FONTS[key].h, textTransform: FONTS[key].ht as 'none' }}>Аа {me.callsign}</b><span>{FONTS[key].n}</span></button>)}</div>
        </section>

        <section className="card pad"><span className="mono">Форма кнопок і карток</span>
          <div className="seg">{(Object.keys(SHAPES) as ShapeId[]).map((key) => <button key={key} className={d.shape === key ? 'on' : ''} aria-pressed={d.shape === key} onClick={() => set({ shape: key })}>{SHAPES[key][0]}</button>)}</div>
        </section>

        <section className="card pad"><span className="mono">Блоки сторінки</span>
          <p className="mu xs" style={{ margin: '4px 0 8px' }}>Перетягніть за ⋮⋮ (пальцем або мишею) або стрілками. 👁 — показати чи сховати.</p>
          <div className="blklist">{d.blocks.map((b, i) => (
            <div key={b.id} data-blk={b.id} ref={(el) => { rows.current[b.id] = el; }}
              className={`blk ${b.on ? '' : 'off'} ${dragId === b.id ? 'drag' : ''} ${overId === b.id && dragId !== b.id ? 'over' : ''}`}>
              <button type="button" className="grip" aria-label={`Перетягнути «${BLOCKS[b.id]}». Стрілки вгору і вниз пересувають`}
                onPointerDown={(e) => onGripDown(e, b.id)} onPointerMove={onGripMove} onPointerUp={onGripEnd} onPointerCancel={onGripEnd} onLostPointerCapture={onGripEnd}
                onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); } if (e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); } }}>⋮⋮</button>
              <span className="grow sm">{BLOCKS[b.id]}</span>
              <button type="button" aria-label="Вище" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button type="button" aria-label="Нижче" onClick={() => move(i, 1)} disabled={i === d.blocks.length - 1}>↓</button>
              <button type="button" aria-label={b.on ? 'Сховати блок' : 'Показати блок'} title={b.on ? 'Сховати' : 'Показати'}
                onClick={() => set({ blocks: cur.current.blocks.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)) })}>{b.on ? '👁' : '＋'}</button>
            </div>
          ))}</div>
          <p className="mu xs">Шапка (аватар, позивний, кнопка «Написати») завжди зверху.</p>
        </section>
      </div>

      <aside className="dz-pv" aria-label="Превʼю сторінки">
        <div className="phone"><div className="notch" /><div className="pvin"><ProfileView initial={previewSoldier} preview /></div></div>
        <div className="mono c">Живе превʼю · {sText.toLowerCase()}</div>
      </aside>

      <button className="pv-fab btn pri" onClick={() => setPvOpen(true)}>👁 Превʼю</button>
      {pvOpen && (
        <Modal title="Превʼю сторінки" onClose={() => setPvOpen(false)} wide>
          <div className="pvsheet"><ProfileView initial={previewSoldier} preview /></div>
        </Modal>
      )}
    </div>
  );
}
