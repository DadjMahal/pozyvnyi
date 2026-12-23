'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { k, time } from '@/lib/format';
import { NETS, SOC } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { Net, SocialAccount, SocialItem } from '@/lib/types';

export default function SocialPanel({ reload }: { reload: () => Promise<void> }) {
  const toast = useToast();
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [items, setItems] = useState<SocialItem[]>([]);

  const load = useCallback(async () => {
    const r = await api<{ accounts: SocialAccount[]; items: SocialItem[] }>('/me/social');
    setAccounts(r.accounts); setItems(r.items);
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); await load(); await reload(); if (ok) toast(ok); } catch (e) { toast((e as Error).message); }
  };
  const connect = async (n: Net) => {
    try { const r = await api<{ url: string }>(`/me/social/${n}/connect`); window.location.href = r.url; } catch (e) { toast((e as Error).message); }
  };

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
            {a && (
              <div className="mu xs" style={{ marginTop: 10 }}>
                Синхронізовано {list.length ? `публікацій: ${list.length}` : 'публікацій ще немає'} · останній раз {time(a.lastSyncedAt)}
              </div>
            )}
          </div>
        );
      })}
      <div className="note">Підключення через офіційні API. Ви лише підключаєте акаунт — нові публікації підтягуються автоматично (і кнопкою «Синхронізувати»). Facebook — пости з вашого особистого профілю; кількість підписників Meta для особистих профілів не віддає, тож лічильник показуємо лише для TikTok.</div>
    </>
  );
}
