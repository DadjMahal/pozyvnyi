import type { CSSProperties } from 'react';
import type { BgId, BlockId, Design, FontId, Net, ShapeId, ThemeId, TrustParts } from './types';

export const NETS: Net[] = ['ig', 'tt', 'x', 'fb'];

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
export const BGS: Record<BgId, string> = { camo: 'Лісовий камуфляж', multicam: 'Мультикам', pixel: 'ММ-14 (піксель)', stripes: 'Тигровий', topo: 'Топокарта', waves: 'Хвилі', plain: 'Суцільний', grid: 'Сітка', glow: 'Сяйво', sonar: 'Радар', radar: 'Приціл', hex: 'Соти', tac: 'Зірки', chevron: 'Шеврони' };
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
  trust: 'Рейтинг довіри', socials: 'Соцмережі · лічильники', fun: 'Смаколики', goals: 'Збори', stream: 'Стріми · анонс',
  links: 'Посилання', supporters: 'Хто підтримав', ig: 'Instagram · сітка', x: 'X · останні пости', feed: 'Останні події', reports: 'Звіти',
};
export const BT: Partial<Record<BlockId, [string, string]>> = {
  fun: ['Смаколики', 'донат в один тап'], goals: ['Збори', 'серйозні речі'], stream: ['Стріми', 'анонс трансляції'], links: ['Посилання', ''],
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

/* ---- Військові фони. Детерміновані (однаковий малюнок при кожному рендері), з безшовним краєм плитки. ----
 * Палітри — реальні: лісовий і мультикам (плями), ММ-14 (цифровий піксель), тигровий (смуги),
 * топокарта (горизонталі), радар, соти, приціл, шеврони. Колір фону — окремо, через --bg. */
const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const I = (v: number) => Math.round(v);
type P2 = [number, number];

/** Замкнена крива Катмулла–Рома через точки → кубічний Безьє (плавний контур плями) */
const curve = (p: P2[]) => {
  const n = p.length; let d = `M${I(p[0][0])} ${I(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i + n - 1) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += `C${I(p1[0] + (p2[0] - p0[0]) / 6)} ${I(p1[1] + (p2[1] - p0[1]) / 6)} ${I(p2[0] - (p3[0] - p1[0]) / 6)} ${I(p2[1] - (p3[1] - p1[1]) / 6)} ${I(p2[0])} ${I(p2[1])}`;
  }
  return d + 'Z';
};
/** Нерівна пляма: 7–11 вершин із випадковим радіусом і поворотом */
const blob = (f: () => number, rx: number, ry: number, n: number, j: number, tilt: number) => {
  const c = Math.cos(tilt), s = Math.sin(tilt), a0 = f() * 2 * Math.PI, p: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 2 * Math.PI, k = 1 - f() * j;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    p.push([x * c - y * s, x * s + y * c]);
  }
  return curve(p);
};
/** Фігура в позиції (x,y) + копії з протилежного краю, якщо вона перетинає межу плитки — шва не видно */
const place = (W: number, H: number, x0: number, y0: number, reach: number, id: string, d: string, attrs = '') => {
  const x = I(x0), y = I(y0);
  const xs = [0, ...(x - reach < 0 ? [W] : []), ...(x + reach > W ? [-W] : [])];
  const ys = [0, ...(y - reach < 0 ? [H] : []), ...(y + reach > H ? [-H] : [])];
  let out = `<path id="${id}" d="${d}" transform="translate(${x} ${y})"${attrs}/>`;
  for (const dx of xs) for (const dy of ys) if (dx || dy) out += `<use href="#${id}" x="${dx}" y="${dy}"/>`;
  return out;
};
type Blot = [col: string, op: number, count: number, rx: P2, ry: P2, n: number, jitter: number, tilt: number];
/** Камуфляж плямами: шари з різною щільністю (великі пласти — вниз, дрібні деталі — зверху) */
const camo = (W: number, H: number, seed: number, layers: Blot[]) => {
  const f = rng(seed); let out = '', k = 0;
  for (const [col, op, cnt, rx, ry, n, j, tilt] of layers) {
    let g = '';
    for (let c = 0; c < cnt; c++) {
      const x = f() * W, y = f() * H;
      const a = rx[0] + f() * (rx[1] - rx[0]), b = ry[0] + f() * (ry[1] - ry[0]);
      g += place(W, H, x, y, Math.max(a, b), `b${k++}`, blob(f, a, b, n, j, (f() - 0.5) * tilt));
    }
    out += `<g fill="${col}" fill-opacity="${op}">${g}</g>`;
  }
  return out;
};
/** ММ-14 («цифровий» піксельний камуфляж): плавний шум 6×6, квантований на 4 кольори, з дрібним зерном */
const pixel = (N: number, cell: number, seed: number, cols: string[], op: number) => {
  const f = rng(seed), L = 6, lat = Array.from({ length: L * L }, () => f());
  const sm = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const gx = (x / N) * L, gy = (y / N) * L, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = sm(gx - x0), ty = sm(gy - y0);
    const v = (i: number, j: number) => lat[((j % L + L) % L) * L + ((i % L + L) % L)];
    return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty;
  };
  const d = cols.map(() => '');
  for (let y = 0; y < N; y++) {
    const row: number[] = [];
    for (let x = 0; x < N; x++) {
      const v = noise(x + 0.5, y + 0.5) + (f() - 0.5) * 0.22;
      row.push(v < 0.36 ? -1 : v < 0.5 ? 0 : v < 0.63 ? 1 : v < 0.78 ? 2 : 3);
    }
    // горизонтальні серії одного кольору — менше елементів у SVG
    for (let x = 0; x < N;) {
      const c = row[x]; let w = 1;
      while (x + w < N && row[x + w] === c) w++;
      if (c >= 0) d[c] += `M${x * cell} ${y * cell}h${w * cell}v${cell}h${-w * cell}z`;
      x += w;
    }
  }
  return cols.map((c, i) => (d[i] ? `<path fill="${c}" fill-opacity="${op}" d="${d[i]}"/>` : '')).join('');
};
/** Тигровий камуфляж: вигнуті смуги різної товщини, які переходять одна в одну */
const tiger = (W: number, H: number, seed: number, cols: [string, number, number][]) => {
  const f = rng(seed), rows = 7, step = 12, total = rows * cols.length; let out = '';
  for (let i = 0; i < total; i++) {
    const [col, op, thick] = cols[i % cols.length];
    const y0 = ((i + 0.5) * H) / total + (f() - 0.5) * 10;
    const k1 = 1 + Math.floor(f() * 2), k2 = 2 + Math.floor(f() * 3), k3 = 3 + Math.floor(f() * 3);
    const p1 = f() * 2 * Math.PI, p2 = f() * 2 * Math.PI, p3 = f() * 2 * Math.PI;
    const top: P2[] = [], bot: P2[] = [];
    for (let x = -step; x <= W + step; x += step) {
      const u = (x / W) * 2 * Math.PI;
      const mid = y0 + 9 * Math.sin(u * k1 + p1) + 4 * Math.sin(u * k2 + p2);
      const t = Math.max(0, thick * (0.55 + 0.45 * Math.sin(u * k3 + p3) + 0.35 * Math.sin(u * (k3 + 2) + p1)));
      top.push([x, mid - t / 2]); bot.push([x, mid + t / 2]);
    }
    const d = 'M' + [...top, ...bot.reverse()].map(([x, y]) => `${I(x)} ${I(y)}`).join('L') + 'Z';
    const reach = thick + 14;
    const ys = [0, ...(y0 - reach < 0 ? [H] : []), ...(y0 + reach > H ? [-H] : [])];
    out += ys.map((dy) => `<path fill="${col}" fill-opacity="${op}" d="${d}"${dy ? ` transform="translate(0 ${dy})"` : ''}/>`).join('');
  }
  return out;
};
/** Топокарта: кілька пагорбів із горизонталями; кожна 3-тя лінія товстіша */
const topo = (W: number, H: number, seed: number, ac: string) => {
  const f = rng(seed); let out = '', k = 0;
  const hills: [number, number, number, number, number][] = [[W * 0.28, H * 0.3, 6, 16, 17], [W * 0.74, H * 0.68, 7, 14, 16], [W * 0.8, H * 0.14, 3, 12, 15], [W * 0.2, H * 0.82, 3, 12, 14]];
  for (const [cx, cy, levels, r0, stepr] of hills) {
    const n = 9, a0 = f() * 2 * Math.PI, prof = Array.from({ length: n }, () => 0.72 + f() * 0.5), ex = 0.8 + f() * 0.5;
    for (let l = 0; l < levels; l++) {
      const r = r0 + l * stepr, p: P2[] = [];
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * 2 * Math.PI, kk = prof[i] + (f() - 0.5) * 0.06;
        p.push([Math.cos(a) * r * kk * ex, Math.sin(a) * r * kk]);
      }
      const idx = l % 3 === 2;
      out += place(W, H, cx, cy, r * 1.3 * Math.max(ex, 1), `t${k++}`, curve(p), ` stroke-opacity="${idx ? 0.26 : 0.13}" stroke-width="${idx ? 1.5 : 1}"`);
    }
    out += `<path d="M${I(cx) - 4} ${I(cy) + 3}l4 -7l4 7z" fill="${ac}" fill-opacity=".3" stroke="none"/>`; // позначка вершини
  }
  return `<g fill="none" stroke="${ac}">${out}</g>`;
};
/** SVG-плитка фону: фігури в сусідніх копіях — край плитки нічого не обрізає */
const svgUrl = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
const around = (w: number, h: number, pts: P2[], draw: (x: number, y: number) => string) =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => pts.map(([x, y]) => draw(x + dx * w, y + dy * h)))).join('');

// палітри реальних візерунків (hex, без теми — так узнаваний саме цей камуфляж)
const WOODLAND: Blot[] = [
  ['#7d7a52', 0.55, 5, [46, 84], [26, 44], 7, 0.4, 0.7], ['#5b4a31', 0.8, 6, [38, 72], [20, 36], 7, 0.45, 0.9],
  ['#3f5226', 0.85, 7, [40, 78], [20, 38], 8, 0.45, 0.8], ['#12140c', 0.9, 7, [20, 46], [6, 13], 7, 0.5, 3.1],
];
const MULTICAM: Blot[] = [
  ['#8d8a63', 0.5, 5, [55, 95], [34, 60], 6, 0.35, 0.6], ['#5c6b3d', 0.6, 7, [34, 62], [18, 32], 7, 0.4, 0.9],
  ['#7a6a4a', 0.6, 6, [28, 50], [13, 24], 7, 0.45, 1.2], ['#39472a', 0.65, 6, [22, 40], [10, 18], 7, 0.45, 1.4],
  ['#2e2619', 0.85, 9, [9, 20], [3, 6], 6, 0.4, 3.1], ['#cfc7a2', 0.55, 9, [5, 10], [3, 5], 6, 0.3, 3.1],
];
const MM14 = ['#6f6d47', '#4c5230', '#8f8762', '#25261a'];
const TIGER: [string, number, number][] = [['#11130c', 0.85, 15], ['#4a5a2b', 0.6, 10]];

type PatternParts = { image: string; size?: string };
const patternCache = new Map<string, PatternParts>();

/**
 * Фонові шари без кольору (колір — окремо, через --bg). Одна функція для свотчів, превʼю і сторінки:
 * вони завжди виглядають однаково. Результат кешується: плитка будується один раз на комбінацію.
 */
export function bgParts(t: Theme, bg: BgId, ac: string): PatternParts {
  const key = `${bg}|${ac}|${t.ol}|${t.mu}`;
  const hit = patternCache.get(key);
  if (hit) return hit;
  const r = buildPattern(t, bg, ac);
  patternCache.set(key, r);
  return r;
}

function buildPattern(t: Theme, bg: BgId, ac: string): PatternParts {
  switch (bg) {
    case 'grid': return { image: `linear-gradient(${hexA(ac, 0.07)} 1px,transparent 1px),linear-gradient(90deg,${hexA(ac, 0.07)} 1px,transparent 1px)`, size: '36px 36px' };
    case 'camo': return { image: svgUrl(320, 320, camo(320, 320, 11, WOODLAND)), size: '320px 320px' };
    case 'multicam': return { image: svgUrl(360, 360, camo(360, 360, 23, MULTICAM)), size: '360px 360px' };
    case 'pixel': return { image: svgUrl(240, 240, pixel(24, 10, 4242, MM14, 0.8)), size: '240px 240px' };
    case 'stripes': return { image: svgUrl(288, 252, tiger(288, 252, 77, TIGER)), size: '288px 252px' };
    case 'topo': return { image: svgUrl(360, 360, topo(360, 360, 5, ac)), size: '360px 360px' };
    // «Радар» — точний малюнок v4-«Топокарти»: концентричні кола з двох центрів
    case 'sonar': return { image: `repeating-radial-gradient(circle at 25% 35%,transparent 0 22px,${hexA(ac, 0.1)} 22px 23px),repeating-radial-gradient(circle at 85% 80%,transparent 0 30px,${hexA(ac, 0.07)} 30px 31px)` };
    case 'waves': {
      const W = 144, H = 48, a = 5, k = (2 * Math.PI) / W;
      const ln = (y: number, o: number) => `<path d="M0 ${y}${Array.from({ length: 37 }, (_, i) => `L${i * 4} ${(y + Math.sin(i * 4 * k) * a).toFixed(1)}`).join('')}" fill="none" stroke="${ac}" stroke-opacity="${o}" stroke-width="1.2"/>`;
      return { image: svgUrl(W, H, ln(9, 0.16) + ln(24, 0.11) + ln(39, 0.08)), size: `${W}px ${H}px` };
    }
    case 'glow': return { image: `radial-gradient(circle at 50% 0%,${hexA(ac, 0.22)},transparent 60%)` };
    case 'radar': {
      const S = 240, c = S / 2;
      return { image: svgUrl(S, S, `<g fill="none" stroke="${ac}" stroke-opacity=".16"><circle cx="${c}" cy="${c}" r="34"/><circle cx="${c}" cy="${c}" r="68"/><circle cx="${c}" cy="${c}" r="102"/></g><path d="M${c} 0V${S}M0 ${c}H${S}" stroke="${ac}" stroke-opacity=".1"/><circle cx="${c}" cy="${c}" r="2.2" fill="${ac}" fill-opacity=".35"/>`), size: `${S}px ${S}px` };
    }
    case 'hex': {
      const r = 16, dx = Math.sqrt(3) * r, W = dx, H = 3 * r;
      const hexPts = (cx: number, cy: number) => [[cx, cy - r], [cx + dx / 2, cy - r / 2], [cx + dx / 2, cy + r / 2], [cx, cy + r], [cx - dx / 2, cy + r / 2], [cx - dx / 2, cy - r / 2]].map((p) => p.join(',')).join(' ');
      const body = around(W, H, [[0, 0], [dx / 2, 24]], (x, y) => `<polygon points="${hexPts(x, y)}" fill="none" stroke="${ac}" stroke-opacity=".2" stroke-width="1.1"/>`);
      return { image: svgUrl(W, H, body), size: `${W}px ${H}px` };
    }
    case 'tac': {
      const S = 96;
      const mark = (x: number, y: number) => `<path d="M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}" stroke="${ac}" stroke-opacity=".3" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.4" fill="${ac}" fill-opacity=".4"/>`;
      return { image: svgUrl(S, S, mark(24, 24) + mark(72, 72) + `<circle cx="72" cy="24" r="0.9" fill="${ac}" fill-opacity=".25"/><circle cx="24" cy="72" r="0.9" fill="${ac}" fill-opacity=".25"/>`), size: `${S}px ${S}px` };
    }
    case 'chevron': return { image: svgUrl(56, 56, `<path d="M0 24L28 0L56 24M0 52L28 28L56 52" fill="none" stroke="${ac}" stroke-opacity=".2" stroke-width="2.4"/>`), size: '56px 56px' };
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

const BLOCK_ORDER: BlockId[] = ['trust', 'fun', 'goals', 'supporters', 'reports', 'socials', 'feed', 'links', 'stream', 'ig', 'x'];
/** Блоки профілю: порядок користувача + нові блоки, яких ще не було в його збереженому дизайні (вимкнені) */
export function normalizeBlocks(blocks: Design['blocks'] | undefined): Design['blocks'] {
  const seen = new Set<string>(); const out: Design['blocks'] = [];
  for (const b of blocks ?? []) { if (!BLOCK_ORDER.includes(b.id) || seen.has(b.id)) continue; seen.add(b.id); out.push(b); }
  for (const id of BLOCK_ORDER) if (!seen.has(id)) out.push({ id, on: false });
  return out;
}
/** Стандартний дизайн (дзеркало Soldier::defaultDesign на бекенді) */
export const DEFAULT_DESIGN: Design = {
  theme: 'olive', accent: '', bg: 'grid', font: 'modern', shape: 'square',
  blocks: BLOCK_ORDER.map((id) => ({ id, on: id !== 'ig' && id !== 'x' })),
};
