
'use client';
import Link from 'next/link';
import type { BlockId } from '@/lib/types';
import { BLOCKS, BT } from '@/lib/theme';

/** Куди вести з порожнього блоку: вкладка кабінету і коротка підказка, що додати */
const SETUP: Partial<Record<BlockId, { tab: string; hint: string }>> = {
  fun: { tab: 'content', hint: 'Смаколики: донат в один тап' },
  goals: { tab: 'content', hint: 'Збір із ціллю і звітом з чеками' },
  links: { tab: 'content', hint: 'Сайт, канал або посилання на збір' },
  reports: { tab: 'content', hint: 'Звіти зʼявляться після закриття збору' },
  feed: { tab: 'content', hint: 'Пости зʼявляться після першої публікації' },
  reels: { tab: 'soc', hint: 'Підключіть TikTok — відео підтягнуться' },
  ig: { tab: 'soc', hint: 'Підключіть Instagram' },
  x: { tab: 'soc', hint: 'Підключіть X' },
  socials: { tab: 'soc', hint: 'Підключіть акаунти — покажемо аудиторію' },
  supporters: { tab: 'mono', hint: 'Зʼявиться після перших донатів через monobank' },
  trust: { tab: 'content', hint: 'Збори зі звітами підвищують довіру' },
};

/** Не налаштовані блоки — внизу сторінки, лише для власника. Кожен веде у відповідний розділ кабінету. */
export default function SetupGroup({ ids }: { ids: BlockId[] }) {
  if (ids.length === 0) return null;
  return (
    <section className="setup" aria-label="Не налаштовано">
      <div className="sh"><span className="mono">Не налаштовано · {ids.length}</span><span className="mu sm">видно лише вам</span></div>
      <div className="setup-grid">
        {ids.map((id) => {
          const cfg = SETUP[id] ?? { tab: 'design', hint: '' };
          const title = BT[id]?.[0] ?? BLOCKS[id];
          return (
            <Link key={id} className="setup-tile" href={`/cabinet?tab=${cfg.tab}`}>
              <span className="setup-title">{title}</span>
              {cfg.hint && <span className="setup-hint mu xs">{cfg.hint}</span>}
              <span className="setup-go">Налаштувати →</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
