
'use client';
import type { Soldier } from '@/lib/types';

type Item = { ok: boolean; label: string; hint: string; tab: string };

/** Чек-лист заповнення профілю: що ще не зроблено і куди перейти. Зникає, коли все готово. */
export default function ProfileChecklist({ me, go }: { me: Soldier; go: (t: string) => void }) {
  const followersTotal = me.followers.ig + me.followers.tt + me.followers.x + (me.followers.fb ?? 0);
  const items: Item[] = [
    { ok: !!me.avatarUrl, label: 'Фото профілю', hint: 'Квадрат 512×512 — з нього починається картка', tab: 'design' },
    { ok: !!me.roleTitle && !!(me.unit || me.front), label: 'Спеціальність і напрямок', hint: 'Видно на картці та в пошуку', tab: 'content' },
    { ok: !!me.bio, label: 'Опис «Про мене»', hint: 'Два-три речення: хто ви і чим займаєтесь', tab: 'content' },
    { ok: me.goals.length + me.fun.length > 0, label: 'Збір або смаколик', hint: 'Хоча б одна ціль або подяка для донатерів', tab: 'content' },
    { ok: !!me.donate?.enabled, label: 'Банка monobank', hint: 'Без неї донати не можуть дійти до вас', tab: 'mono' },
    { ok: me.social.length > 0 || followersTotal > 0, label: 'Соцмережі', hint: 'Підключіть акаунти — вони підвищують довіру', tab: 'soc' },
    { ok: me.links.length > 0, label: 'Посилання', hint: 'Сайт, канал або збір', tab: 'content' },
    { ok: me.status === 'verified', label: 'Верифікація', hint: 'Селфі і код поручителя — до +35 балів довіри', tab: 'content' },
  ];
  const todo = items.filter((i) => !i.ok);
  if (todo.length === 0) return null;
  const done = items.length - todo.length;
  return (
    <section className="card pad checklist" style={{ marginBottom: 14 }}>
      <div className="row"><b>Заповніть профіль</b><span className="mono">{done}/{items.length}</span></div>
      <div className="bar" style={{ margin: '10px 0 12px' }}><i style={{ width: `${Math.round((done / items.length) * 100)}%` }} /></div>
      <ul className="checklist-list">
        {todo.map((i) => (
          <li key={i.label}>
            <div><b>{i.label}</b><div className="mu xs">{i.hint}</div></div>
            <button className="btn sm" onClick={() => go(i.tab)}>Заповнити →</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
