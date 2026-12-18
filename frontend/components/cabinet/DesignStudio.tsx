'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { ACCENTS, BGS, BLOCKS, FONTS, PRESETS, SHAPES, THEMES, accentOf, bgStyle } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { BgId, Design, FontId, Me, ShapeId, ThemeId } from '@/lib/types';
import ProfileView from '../profile/ProfileView';
import MediaCard from './MediaCard';

const DEFAULT: Design = {
  theme: 'olive', accent: '', bg: 'grid', font: 'modern', shape: 'square',
  blocks: (['trust', 'socials', 'fun', 'goals', 'reels', 'links', 'supporters', 'feed', 'reports', 'ig', 'x'] as const).map((id) => ({ id, on: id !== 'ig' && id !== 'x' })),
};

export default function DesignStudio({ me, onSaved, onMedia }: { me: Me; onSaved: (d: Design) => void; onMedia?: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Design>(me.design);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const first = useRef(true);
  const [saving, setSaving] = useState(false);

  // автозбереження: зміни застосовуються миттєво, превʼю живе
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(async () => {
      setSaving(true);
      try { await api<Design>('/me/design', { method: 'PUT', json: d }); onSaved(d); }
      catch (e) { toast((e as Error).message); } finally { setSaving(false); }
    }, 500);
    return () => clearTimeout(t);
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = async () => {
    setManual(false);
    setD(DEFAULT);
    setSaving(true);
    try { await api<Design>('/me/design', { method: 'PUT', json: DEFAULT }); onSaved(DEFAULT); toast('Скинуто до стандартного ✓'); }
    catch (e) { toast((e as Error).message); } finally { setSaving(false); }
  };

  const t = THEMES[d.theme];
  const ac = accentOf(d);
  // найлогічніша поведінка виділення: пресет підсвічений, доки після нього не чіпали жоден окремий контрол;
  // остання дія (пресет або окремий контрол) визначає, що саме виділено
  const [manual, setManual] = useState(false);
  const set = (patch: Partial<Design>) => { setManual(true); setD((x) => ({ ...x, ...patch })); };
  const move = (i: number, dir: number) => {
    const j = i + dir; if (j < 0 || j >= d.blocks.length) return;
    const b = [...d.blocks]; [b[i], b[j]] = [b[j], b[i]]; set({ blocks: b });
  };
  const drop = (target: string) => {
    if (!drag || drag === target) return;
    const b = [...d.blocks];
    const from = b.findIndex((x) => x.id === drag), to = b.findIndex((x) => x.id === target);
    const [m] = b.splice(from, 1); b.splice(to, 0, m); set({ blocks: b });
  };

  return (
    <div className="dz">
      <div className="dz-ctl">
        <MediaCard me={me} kinds={['avatar', 'backdrop']} title="Аватарка і підложка" onDone={() => onMedia?.()} />
        <div className="card pad"><span className="mono">Готові стилі</span>
          <div className="presets">{PRESETS.map(([n, p]) => {
            const pt = THEMES[p.theme], f = FONTS[p.font];
            const on = !manual && d.theme === p.theme && d.bg === p.bg && d.font === p.font && d.shape === p.shape;
            return (
              <button key={n} className={`pre ${on ? 'on' : ''}`} onClick={() => { setManual(false); set({ ...p, accent: '' }); }}>
                <div className="pz" style={bgStyle(pt, p.bg, pt.ac)}><b style={{ color: pt.tx, fontFamily: f.h, textTransform: f.ht as 'none' }}>{me.callsign}</b><i style={{ background: pt.ac, borderRadius: SHAPES[p.shape][1] }} /></div>
                <span className="nm">{n}</span>
              </button>
            );
          })}</div>
        </div>
        <div className="card pad"><span className="mono">Палітра</span>
          <div className="themes">{(Object.keys(THEMES) as ThemeId[]).map((key) => (
            <button key={key} className={`chipsw ${d.theme === key ? 'on' : ''}`} onClick={() => set({ theme: key })}>
              <span><i style={{ background: THEMES[key].bg }} /><i style={{ background: THEMES[key].p2 }} /><i style={{ background: THEMES[key].ac }} /></span>{THEMES[key].n}
            </button>
          ))}</div>
        </div>
        <div className="card pad"><span className="mono">Акцентний колір</span>
          <div className="dots">
            {ACCENTS.map((c) => <button key={c} className={`dot ${d.accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ accent: c })} title={c} />)}
            <label className="pick" title="Свій колір">+<input type="color" value={ac} onChange={(e) => set({ accent: e.target.value })} /></label>
            <button className={`chip ${d.accent ? '' : 'on'}`} onClick={() => set({ accent: '' })}>Як у палітрі</button>
          </div>
        </div>
        <div className="card pad"><span className="mono">Фон</span>
          {me.coverUrl ? (
            <>
              <p className="mu sm">Фон сторінки задано обкладинкою, щоб повернути вибір стандартних фонів приберіть обкладинку.</p>
              <div style={{ height: 8 }} />
              <MediaCard me={me} kinds={['cover']} title="" compact onDone={() => onMedia?.()} />
            </>
          ) : (
            <>
              <div className="bgs">{(Object.keys(BGS) as BgId[]).map((key) => <button key={key} className={`bg-sw ${d.bg === key ? 'on' : ''}`} onClick={() => set({ bg: key })}><span style={bgStyle(t, key, ac)} />{BGS[key]}</button>)}</div>
              <div style={{ height: 10 }} />
              <MediaCard me={me} kinds={['cover']} title="Або завантаж обкладинку (16:9) — вона стане фоном сторінки" compact onDone={() => onMedia?.()} />
            </>
          )}
        </div>
        <div className="card pad"><span className="mono">Типографіка</span>
          <div className="fonts">{(Object.keys(FONTS) as FontId[]).map((key) => <button key={key} className={`ft ${d.font === key ? 'on' : ''}`} onClick={() => set({ font: key })}><b style={{ fontFamily: FONTS[key].h, textTransform: FONTS[key].ht as 'none' }}>Аа {me.callsign}</b><span>{FONTS[key].n}</span></button>)}</div>
        </div>
        <div className="card pad"><span className="mono">Форма кнопок і карток</span>
          <div className="seg">{(Object.keys(SHAPES) as ShapeId[]).map((key) => <button key={key} className={d.shape === key ? 'on' : ''} onClick={() => set({ shape: key })}>{SHAPES[key][0]}</button>)}</div>
        </div>
        <div className="card pad"><span className="mono">Блоки сторінки · перетягніть або ↑↓</span>
          <div>{d.blocks.map((b, i) => (
            <div key={b.id} draggable
              className={`blk ${b.on ? '' : 'off'} ${drag === b.id ? 'drag' : ''} ${over === b.id ? 'over' : ''}`}
              onDragStart={() => setDrag(b.id)} onDragEnd={() => { setDrag(null); setOver(null); }}
              onDragOver={(e) => { e.preventDefault(); setOver(b.id); }} onDrop={(e) => { e.preventDefault(); drop(b.id); setOver(null); }}>
              <span className="grip">⋮⋮</span><span className="grow sm">{BLOCKS[b.id]}</span>
              <button onClick={() => move(i, -1)}>↑</button><button onClick={() => move(i, 1)}>↓</button>
              <button title="Показати/сховати" onClick={() => set({ blocks: d.blocks.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)) })}>{b.on ? '👁' : '—'}</button>
            </div>
          ))}</div>
          <p className="mu xs">Шапка (аватар, позивний, кнопка «Написати») завжди зверху.</p>
        </div>
        <button className={`btn ${saving ? 'busy' : ''}`} disabled={saving} onClick={reset}>Скинути до стандартного</button>
      </div>
      <div className="dz-pv">
        <div className="phone"><div className="notch" /><div className="pvin"><ProfileView initial={{ ...me, design: d }} preview /></div></div>
        <div className="mono c">Живий перегляд · зміни застосовуються миттєво{saving ? ' · зберігаємо…' : ''}</div>
      </div>
    </div>
  );
}
