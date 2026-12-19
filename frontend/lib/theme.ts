import type { CSSProperties } from 'react';
import type { BgId, BlockId, Design, FontId, Net, ShapeId, ThemeId, TrustParts } from './types';

export const NETS: Net[] = ['ig', 'tt', 'x'];

type Theme = { n: string; bg: string; p1: string; p2: string; ln: string; ln2: string; tx: string; mu: string; ac: string; ol: string; on: string };
export const THEMES: Record<ThemeId, Theme> = {
  olive: { n: 'Олива', bg: '#0b0d09', p1: '#12150e', p2: '#181c13', ln: '#242a1c', ln2: '#343b29', tx: '#e9e6da', mu: '#8a8f78', ac: '#d6c47c', ol: '#5f6d36', on: '#12140d' },
  night: { n: 'Нічне бачення', bg: '#050806', p1: '#0a110c', p2: '#0f1912', ln: '#17271b', ln2: '#22392a', tx: '#d7f5dc', mu: '#6f9a78', ac: '#5dff8a', ol: '#1f5a30', on: '#04140a' },
  desert: { n: 'Пустеля', bg: '#e8dfcb', p1: '#f3ecdc', p2: '#e6dcc5', ln: '#d4c8ac', ln2: '#bfb091', tx: '#2b2619', mu: '#7a6f55', ac: '#8a5a2b', ol: '#a8915f', on: '#fff8ec' },
  navy: { n: 'Флот', bg: '#070b12', p1: '#0d1420', p2: '#121b2b', ln: '#1c2840', ln2: '#2a3a5a', tx: '#e3e9f5', mu: '#7d8aa6', ac: '#ffd34d', ol: '#24406e', on: '#151000' },
  ash: { n: 'Попіл', bg: '#101010', p1: '#181818', p2: '#202020', ln: '#2b2b2b', ln2: '#3a3a3a', tx: '#f0f0f0', mu: '#8c8c8c', ac: '#ff5a36', ol: '#4a4a4a', on: '#ffffff' },
  woodland: { n: 'Лісовий', bg: '#0d110a', p1: '#131a0e', p2: '#1a2312', ln: '#26301b', ln2: '#35422a', tx: '#e4e0cc', mu: '#8d8f6c', ac: '#c2a86a', ol: '#4b5a2c', on: '#11140b' },
  steel: { n: 'Сталь', bg: '#0b0f13', p1: '#11171d', p2: '#18212a', ln: '#222d38', ln2: '#2f3d4b', tx: '#e6edf3', mu: '#8593a1', ac: '#b5c4d3', ol: '#3a4b5c', on: '#0a0f14' },
  snow: { n: 'Зимовий', bg: '#eef1f0', p1: '#ffffff', p2: '#f2f5f4', ln: '#dde3e1', ln2: '#c6cfcc', tx: '#1a2220', mu: '#6c7a76', ac: '#2f6b4f', ol: '#8fa39b', on: '#ffffff' },
};
export const ACCENTS = ['#d6c47c', '#9dc35b', '#5dff8a', '#ffd34d', '#ff5a36', '#4da3ff', '#c9a0ff'];
export const BGS: Record<BgId, string> = { multicam: 'Мультикам', pixel: 'Піксель', plain: 'Суцільний', grid: 'Сітка', camo: 'Камуфляж', stripes: 'Смуги', topo: 'Топокарта', glow: 'Сяйво', radar: 'Радар', hex: 'Соти', tac: 'Приціл', chevron: 'Шеврони' };
export const FONTS: Record<FontId, { n: string; b: string; h: string; ht: string; hs: string }> = {
  modern: { n: 'Сучасний', b: 'Inter,system-ui,sans-serif', h: 'Inter,system-ui,sans-serif', ht: 'none', hs: '-.02em' },
  stencil: { n: 'Трафарет', b: 'system-ui,sans-serif', h: "'Arial Black',Impact,system-ui,sans-serif", ht: 'uppercase', hs: '.03em' },
  tech: { n: 'Технічний', b: 'ui-monospace,Menlo,Consolas,monospace', h: 'ui-monospace,Menlo,Consolas,monospace', ht: 'uppercase', hs: '.05em' },
  field: { n: 'Польовий', b: "'Arial Narrow',Arial,system-ui,sans-serif", h: "'Arial Narrow','Arial Black',Impact,sans-serif", ht: 'uppercase', hs: '.02em' },
  serif: { n: 'Класичний', b: "Georgia,'Times New Roman',serif", h: "Georgia,'Times New Roman',serif", ht: 'none', hs: '-.01em' },
};
export const SHAPES: Record<ShapeId, [string, string]> = { square: ['Квадрат', '3px'], round: ['Округлі', '14px'], chamfer: ['Фаска', '2px'] };
export const PRESETS: [string, Pick<Design, 'theme' | 'bg' | 'font' | 'shape'>][] = [
  ['Штурм', { theme: 'olive', bg: 'camo', font: 'stencil', shape: 'chamfer' }],
  ['Нічна зміна', { theme: 'night', bg: 'grid', font: 'tech', shape: 'square' }],
  ['Пустеля', { theme: 'desert', bg: 'stripes', font: 'stencil', shape: 'square' }],
  ['Флот', { theme: 'navy', bg: 'topo', font: 'modern', shape: 'round' }],
  ['Попіл', { theme: 'ash', bg: 'glow', font: 'modern', shape: 'round' }],
  ['Мінімал', { theme: 'snow', bg: 'plain', font: 'serif', shape: 'round' }],
];
export const BLOCKS: Record<BlockId, string> = {
  trust: 'Рейтинг довіри', socials: 'Соцмережі · лічильники', fun: 'Смаколики', goals: 'Збори', reels: 'Відео · Reels і TikTok',
  links: 'Посилання', supporters: 'Хто підтримав', ig: 'Instagram · сітка', x: 'X · останні пости', feed: 'Останні події', reports: 'Звіти',
};
export const BT: Partial<Record<BlockId, [string, string]>> = {
  fun: ['Смаколики', 'донат в один тап'], goals: ['Збори', 'серйозні речі'], reels: ['Відео', 'Reels · TikTok'], links: ['Посилання', ''],
  supporters: ['Хто вже підтримав', ''], ig: ['Instagram', ''], x: ['X / Twitter', ''], feed: ['Останні події', ''], reports: ['Звіти', 'куди пішли гроші'],
};
export const SOC = { ig: { n: 'Instagram', i: 'IG' }, tt: { n: 'TikTok', i: 'TT' }, x: { n: 'X', i: 'X' }, fb: { n: 'Facebook', i: 'FB' } } as const;
export const TP: [keyof TrustParts, string, number, string][] = [
  ['v', 'Верифікація', 25, 'Селфі у військовій формі, перевірка модератором'],
  ['r', 'Звітність', 35, 'Збори, закриті звітом із чеками'],
  ['s', 'Швидкість звітів', 10, 'Звіт протягом 14 днів після закриття'],
  ['c', 'Спільнота', 20, 'Підтвердження донатерів, відсутність скарг'],
  ['so', 'Соцмережі', 10, 'Підтверджені акаунти та активність'],
  ['ref', 'Бонус поручителя', 10, 'Привів верифікований військовий: +5…+10 балів; разом не більше 100'],
];

export const hexA = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
export const onColor = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? '#111' : '#fff';
};

/** Детермінований генератор (LCG): однаковий малюнок при кожному рендері */
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** Нерівний плямистий силует: вершини від центру (одні для всіх копій — шов без розривів) */
const blotch = (seed: number, r: number): [number, number][] => {
  const f = rng(seed); const pts: [number, number][] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (f() - 0.5) * 0.35;
    const rr = r * (0.55 + f() * 0.6);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.7]);
  }
  return pts;
};
/** Плями 4–5 кольорів, розкидані по плитці з копіями на краях — без обрізаних країв */
const camoLayers = (W: number, H: number, colors: [string, number][], count: number, seed0: number, rMin: number, rMax: number) => {
  const f = rng(seed0); let body = '';
  for (let i = 0; i < count; i++) {
    const [col, op] = colors[Math.floor(f() * colors.length)];
    const x = f() * W, y = f() * H, r = rMin + f() * (rMax - rMin);
    const pts = blotch(seed0 * 97 + i * 13 + 7, r);
    body += around(W, H, [[x, y]], (cx, cy) =>
      `<polygon points="${pts.map(([dx, dy]) => `${(cx + dx).toFixed(1)},${(cy + dy).toFixed(1)}`).join(' ')}" fill="${col}" fill-opacity="${op}"/>`);
  }
  return body;
};

/**
 * Фонові шари без кольору (колір — окремо, через --bg). Одна функція для свотчів, превʼю і сторінки:
 * вони завжди виглядають однаково. Сторінка читає --pg-* у globals.css (без інлайн-шорткатів).
 */
/** SVG-плитка фону: фігури в сусідніх копіях — край плитки нічого не обрізає (шва не видно) */
const svgUrl = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
const around = (w: number, h: number, pts: [number, number][], draw: (x: number, y: number) => string) =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => pts.map(([x, y]) => draw(x + dx * w, y + dy * h)))).join('');

/**
 * Фонові шари без кольору (колір — окремо, через --bg). Одна функція для свотчів, превʼю і сторінки.
 * Військові шаблони: радар, соти, приціл, шеврони.
 */
export function bgParts(t: Theme, bg: BgId, ac: string): { image: string; size?: string } {
  switch (bg) {
    case 'grid': return { image: `linear-gradient(${hexA(ac, 0.07)} 1px,transparent 1px),linear-gradient(90deg,${hexA(ac, 0.07)} 1px,transparent 1px)`, size: '36px 36px' };
    case 'camo': return { image: svgUrl(340, 340, camoLayers(340, 340, [[t.ol, 0.92], ['#2a2e1c', 0.85], ['#8c7a4b', 0.8], ['#3a2f22', 0.85]], 22, 11, 26, 52)), size: '340px 340px' };
    case 'multicam': return { image: svgUrl(320, 320, camoLayers(320, 320, [['#4b5a2c', 0.92], ['#2b3322', 0.9], ['#8d7d52', 0.86], ['#3c3024', 0.9], ['#6b7a4c', 0.86]], 30, 23, 14, 34)), size: '320px 320px' };
    case 'pixel': {
      const cell = 16, N = 20, W = cell * N, f = rng(4242);
      let body = '';
      for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
        if (f() < 0.45) continue;
        const op = [0.32, 0.2, 0.1][Math.floor(f() * 3)];
        body += `<rect x="${gx * cell}" y="${gy * cell}" width="${cell}" height="${cell}" fill="${ac}" fill-opacity="${op}"/>`;
      }
      return { image: svgUrl(W, W, body), size: `${W}px ${W}px` };
    }
    case 'stripes': return { image: `repeating-linear-gradient(-45deg,${hexA(t.ol, 0.14)} 0 12px,transparent 12px 24px)` };
    case 'topo': return { image: `repeating-radial-gradient(circle at 25% 35%,transparent 0 22px,${hexA(ac, 0.1)} 22px 23px),repeating-radial-gradient(circle at 85% 80%,transparent 0 30px,${hexA(ac, 0.07)} 30px 31px)` };
    case 'glow': return { image: `radial-gradient(circle at 50% 0%,${hexA(ac, 0.22)},transparent 60%)` };
    case 'radar': {
      const S = 240, c = S / 2;
      return { image: svgUrl(S, S, `<g fill="none" stroke="${ac}" stroke-opacity=".16"><circle cx="${c}" cy="${c}" r="34"/><circle cx="${c}" cy="${c}" r="68"/><circle cx="${c}" cy="${c}" r="102"/></g><path d="M${c} 0V${S}M0 ${c}H${S}" stroke="${ac}" stroke-opacity=".1"/><circle cx="${c}" cy="${c}" r="2.2" fill="${ac}" fill-opacity=".35"/>`), size: `${S}px ${S}px` };
    }
    case 'hex': {
      const r = 16, dx = Math.sqrt(3) * r, W = dx, H = 3 * r; // період: два ряди (1.5r на ряд)
      const pts = (cx: number, cy: number) => [[cx, cy - r], [cx + dx / 2, cy - r / 2], [cx + dx / 2, cy + r / 2], [cx, cy + r], [cx - dx / 2, cy + r / 2], [cx - dx / 2, cy - r / 2]].map((p) => p.join(',')).join(' ');
      const body = around(W, H, [[0, 0], [dx / 2, 24]], (x, y) => `<polygon points="${pts(x, y)}" fill="none" stroke="${ac}" stroke-opacity=".2" stroke-width="1.1"/>`);
      return { image: svgUrl(W, H, body), size: `${W}px ${H}px` };
    }
    case 'tac': {
      const S = 96;
      const mark = (x: number, y: number) => `<path d="M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}" stroke="${ac}" stroke-opacity=".3" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.4" fill="${ac}" fill-opacity=".4"/>`;
      return { image: svgUrl(S, S, mark(24, 24) + mark(72, 72) + `<circle cx="72" cy="24" r="0.9" fill="${ac}" fill-opacity=".25"/><circle cx="24" cy="72" r="0.9" fill="${ac}" fill-opacity=".25"/>`), size: `${S}px ${S}px` };
    }
    case 'chevron': {
      const W = 56, H = 56;
      return { image: svgUrl(W, H, `<path d="M0 24L28 0L56 24M0 52L28 28L56 52" fill="none" stroke="${ac}" stroke-opacity=".2" stroke-width="2.4"/>`), size: `${W}px ${H}px` };
    }
    default: return { image: 'none' };
  }
}

export function bgStyle(t: Theme, bg: BgId, ac: string): CSSProperties {
  const p = bgParts(t, bg, ac);
  return { backgroundColor: t.bg, backgroundImage: p.image, backgroundSize: p.size ?? 'auto', backgroundRepeat: 'repeat' };
}

export const accentOf = (d: Pick<Design, 'theme' | 'accent'>) => d.accent || (THEMES[d.theme] ?? THEMES.olive).ac;
export const onOf = (d: Pick<Design, 'theme' | 'accent'>) => (d.accent ? onColor(d.accent) : (THEMES[d.theme] ?? THEMES.olive).on);

/**
 * Стиль сторінки профілю. Усе — CSS-змінні: фон (--pg-*) рахується в одному місці (globals.css).
 * cover — URL обкладинки (замість шаблону). preview — превʼю в дизайн-студії: без fixed, щоб не розтягувалось на весь екран.
 */
export function themeStyle(d: Design, cover?: string | null, preview = false): CSSProperties {
  const t = THEMES[d.theme] ?? THEMES.olive;
  const f = FONTS[d.font] ?? FONTS.modern;
  const ac = accentOf(d);
  const p = bgParts(t, d.bg, ac);
  const vars: Record<string, string> = {
    '--bg': t.bg, '--p1': t.p1, '--p2': t.p2, '--ln': t.ln, '--ln2': t.ln2, '--tx': t.tx, '--mu': t.mu, '--ac': ac, '--ol': t.ol,
    '--on': onOf(d), '--hf': f.h, '--ht': f.ht, '--hs': f.hs, '--r': (SHAPES[d.shape] ?? SHAPES.square)[1],
    '--pg-image': p.image, '--pg-size': p.size ?? 'auto', '--pg-repeat': 'repeat', '--pg-pos': '0 0', '--pg-attach': 'scroll',
  };
  if (cover) Object.assign(vars, {
    '--cover': `url(${JSON.stringify(cover)})`,
    '--pg-image': `url(${JSON.stringify(cover)})`, '--pg-size': 'cover', '--pg-repeat': 'no-repeat', '--pg-pos': 'center',
    '--pg-attach': preview ? 'scroll' : 'fixed',
  });
  return { ...(vars as CSSProperties), fontFamily: f.b, color: t.tx };
}

const BLOCK_ORDER: BlockId[] = ['trust', 'socials', 'fun', 'goals', 'reels', 'links', 'supporters', 'feed', 'reports', 'ig', 'x'];
/** Блоки профілю: порядок користувача + нові блоки, яких ще не було в його збереженому дизайні (вимкнені) */
export function normalizeBlocks(blocks: Design['blocks'] | undefined): Design['blocks'] {
  const seen = new Set<string>(); const out: Design['blocks'] = [];
  for (const b of blocks ?? []) { if (!seen.has(b.id)) { seen.add(b.id); out.push(b); } }
  for (const id of BLOCK_ORDER) if (!seen.has(id)) out.push({ id, on: false });
  return out;
}
/** Стандартний дизайн (дзеркало Soldier::defaultDesign на бекенді) */
export const DEFAULT_DESIGN: Design = {
  theme: 'olive', accent: '', bg: 'grid', font: 'modern', shape: 'square',
  blocks: BLOCK_ORDER.map((id) => ({ id, on: id !== 'ig' && id !== 'x' })),
};
