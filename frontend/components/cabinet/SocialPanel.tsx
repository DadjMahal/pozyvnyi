'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { k, time } from '@/lib/format';
import { NETS, SOC } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { Net, SocialAccount, SocialItem } from '@/lib/types';
import { Media } from '../profile/parts';

export default function SocialPanel({ reload }: { reload: () => Promise<void> }) {
  const toast = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [fbCount, setFbCount] = useState('');
  const [items, setItems] = useState<SocialItem[]>([]);

  const load = useCallback(async () => {
    const r = await api<{ accounts: SocialAccount[]; items: SocialItem[] }>('/me/social');
    setAccounts(r.accounts); setItems(r.items);
    const f = r.accounts.find((x) => x.network === 'fb');
    if (f) setFbCount(String(f.followers ?? 0));
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); await load(); await reload(); if (ok) toast(ok); } catch (e) { toast((e as Error).message); }
  };
  const connect = async (n: Net) => {
    try { const r = await api<{ url: string }>(`/me/social/${n}/connect`); window.location.href = r.url; } catch (e) { toast((e as Error).message); }
  };
  const patchItem = (i: SocialItem, patch: { pinned?: boolean; hidden?: boolean }) => act(() => api(`/me/social-items/${i.id}`, { method: 'PATCH', json: patch }));

  return (
    <>
      {NETS.map((n) => {
        const a = accounts.find((x) => x.network === n);
        const list = items.filter((i) => i.network === n);
        return (
          <div className="card pad" style={{ marginBottom: 14 }} key={n}>
            <div className="row wrapx">
              <span className={`sbadge ${n}`}>{SOC[n].i}</span>
              <div className="grow"><b>{SOC[n].n}</b><div className="mu xs">{a ? `@${a.handle ?? '—'} · ${k(a.followers)} підписників · синхр. ${time(a.lastSyncedAt)}` : 'Не підключено'}</div></div>
              {a ? <>
                <button className="btn sm" onClick={() => act(() => api(`/me/social/${n}/sync`, { method: 'POST' }), 'Синхронізовано')}>⟳ Синхронізувати</button>
                <button className="btn sm" onClick={() => act(() => api(`/me/social/${n}`, { method: 'DELETE' }), 'Відключено')}>Відключити</button>
              </> : <button className="btn pri sm" onClick={() => connect(n)}>Підключити</button>}
            </div>
            {n === 'fb' && a && (
              <div className="row wrapx" style={{ marginTop: 10, gap: 8, alignItems: 'center' }}>
                <span className="mu xs">Підписники (вручну — Meta не віддає для особистих профілів):</span>
                <input type="number" min={0} max={100000000} value={fbCount} onChange={(e) => setFbCount(e.target.value)} style={{ width: 130 }} />
                <button className="btn sm" onClick={() => act(() => api('/me/social/fb', { method: 'PATCH', json: { followers: Number(fbCount) || 0 } }), 'Збережено')}>Зберегти</button>
              </div>
            )}
            {n === 'ig' && !a && (
              <div className="note" style={{ marginTop: 10 }}>
                <b>Як підключити Instagram за 2 хвилини:</b>
                <ol style={{ margin: '6px 0 0 18px', padding: 0 }}>
                  <li>У застосунку Instagram: Налаштування → Тип акаунта → «Перейти на професійний акаунт» → <b>Creator</b> (безкоштовно, оборотньо).</li>
                  <li>Натисніть «Підключити» → увійдіть через Instagram або Facebook.</li>
                  <li>Дозвольте доступ — пости й підписники зʼявляться автоматично.</li>
                </ol>
              </div>
            )}
            {a && <>
              <label className="tog" style={{ margin: '12px 0' }}><input type="checkbox" checked={a.autoImport} onChange={(e) => act(() => api(`/me/social/${n}`, { method: 'PATCH', json: { auto_import: e.target.checked } }))} /> Автоматично імпортувати нові публікації</label>
              <div className="impg">
                {list.length ? list.map((i) => (
                  <div key={i.id} className={`impi ${i.hidden ? 'off' : ''}`}>
                    {i.type === 'tweet' ? <div className="tw">{i.caption}</div> : <Media i={i} mode="sq" onOpen={() => i.permalink && window.open(i.permalink, '_blank')} />}
                    <div className="impa">
                      <button title="Закріпити" onClick={() => patchItem(i, { pinned: !i.pinned })}>{i.pinned ? '★' : '☆'}</button>
                      <button title="Сховати" onClick={() => patchItem(i, { hidden: !i.hidden })}>{i.hidden ? '⊘' : '👁'}</button>
                    </div>
                  </div>
                )) : <p className="mu sm">Публікацій ще немає</p>}
              </div>
            </>}
          </div>
        );
      })}
      <div className="note">Підключення через OAuth офіційних API. Ми показуємо ваші публікації у блоках «Відео», «Instagram», «X» і в «Стрічці» з кнопкою подяки під кожною. Facebook — пости з вашого особистого профілю (підписники для профілю недоступні). Instagram потребує професійного акаунта (Creator/Business) — перемикається безкоштовно за 2 кліки в налаштуваннях Instagram. ★ — закріпити, 👁 — сховати.</div>
    </>
  );
}
