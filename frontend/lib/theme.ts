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
  snow: { n: 'Зимовий', bg: '#eef1f0', p1: '#ffffff', p2: '#f2f5f4', ln: '#dde3e1', ln2: '#c6cfcc', tx: '#1a2220', mu: '#6c7a76', ac: '#2f6b4f', ol: '#8fa39b', on: '#ffffff' },
};
export const ACCENTS = ['#d6c47c', '#9dc35b', '#5dff8a', '#ffd34d', '#ff5a36', '#4da3ff', '#c9a0ff'];
export const BGS: Record<BgId, string> = { plain: 'Суцільний', grid: 'Сітка', camo: 'Камуфляж', stripes: 'Смуги', topo: 'Топокарта', glow: 'Сяйво' };
export const FONTS: Record<FontId, { n: string; b: string; h: string; ht: string; hs: string }> = {
  modern: { n: 'Сучасний', b: 'Inter,system-ui,sans-serif', h: 'Inter,system-ui,sans-serif', ht: 'none', hs: '-.02em' },
  stencil: { n: 'Трафарет', b: 'system-ui,sans-serif', h: "'Arial Black',Impact,system-ui,sans-serif", ht: 'uppercase', hs: '.03em' },
  tech: { n: 'Технічний', b: 'ui-monospace,Menlo,Consolas,monospace', h: 'ui-monospace,Menlo,Consolas,monospace', ht: 'uppercase', hs: '.05em' },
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
  ['v', 'Верифікація', 30, 'Селфі у військовій формі, перевірка модератором'],
  ['r', 'Звітність', 30, 'Збори, закриті звітом із чеками'],
  ['s', 'Швидкість звітів', 15, 'Звіт протягом 14 днів після закриття'],
  ['c', 'Спільнота', 15, 'Підтвердження донатерів, відсутність скарг'],
  ['so', 'Соцмережі', 10, 'Підтверджені акаунти та активність'],
];

export const hexA = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
export const onColor = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? '#111' : '#fff';
};

/**
 * Фонові шари без кольору (колір — окремо, через --bg). Одна функція для свотчів, превʼю і сторінки:
 * вони завжди виглядають однаково. Сторінка читає --pg-* у globals.css (без інлайн-шорткатів).
 */
export function bgParts(t: Theme, bg: BgId, ac: string): { image: string; size?: string } {
  switch (bg) {
    case 'grid': return { image: `linear-gradient(${hexA(ac, 0.07)} 1px,transparent 1px),linear-gradient(90deg,${hexA(ac, 0.07)} 1px,transparent 1px)`, size: '36px 36px' };
    case 'camo': return {
      image: [
        `radial-gradient(ellipse 70px 42px at 20% 30%,${hexA(t.ol, 0.34)} 60%,transparent 62%)`,
        `radial-gradient(ellipse 52px 76px at 72% 58%,${hexA(t.ol, 0.26)} 60%,transparent 62%)`,
        `radial-gradient(ellipse 90px 34px at 42% 86%,${hexA(t.mu, 0.15)} 60%,transparent 62%)`,
        `radial-gradient(ellipse 44px 54px at 88% 14%,${hexA(t.ol, 0.3)} 60%,transparent 62%)`,
        `radial-gradient(ellipse 60px 30px at 8% 72%,${hexA(t.mu, 0.13)} 60%,transparent 62%)`,
      ].join(','),
      size: '220px 220px',
    };
    case 'stripes': return { image: `repeating-linear-gradient(-45deg,${hexA(t.ol, 0.14)} 0 12px,transparent 12px 24px)` };
    case 'topo': return { image: `repeating-radial-gradient(circle at 25% 35%,transparent 0 22px,${hexA(ac, 0.1)} 22px 23px),repeating-radial-gradient(circle at 85% 80%,transparent 0 30px,${hexA(ac, 0.07)} 30px 31px)` };
    case 'glow': return { image: `radial-gradient(circle at 50% 0%,${hexA(ac, 0.22)},transparent 60%)` };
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
/** Стандартний дизайн (дзеркало Soldier::defaultDesign на бекенді) */
export const DEFAULT_DESIGN: Design = {
  theme: 'olive', accent: '', bg: 'grid', font: 'modern', shape: 'square',
  blocks: BLOCK_ORDER.map((id) => ({ id, on: id !== 'ig' && id !== 'x' })),
};
