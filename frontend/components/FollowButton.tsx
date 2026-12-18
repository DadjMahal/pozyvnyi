'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';

/** Стежити за військовим: оптимістичне перемикання, відкат при помилці. Кнопки для донатера-«цілі» немає — його не стежать. */
export default function FollowButton({ soldier, onChange }: {
  soldier: { slug: string; following?: boolean; platformFollowers: number };
  onChange?: (following: boolean, followers: number) => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [st, setSt] = useState({ following: !!soldier.following, followers: soldier.platformFollowers });
  const [busy, setBusy] = useState(false);
  useEffect(() => { setSt({ following: !!soldier.following, followers: soldier.platformFollowers }); }, [soldier.following, soldier.platformFollowers, soldier.slug]);

  async function toggle() {
    if (busy) return;
    if (!user) { toast('Увійдіть, щоб стежити за військовими'); return; }
    const prev = st;
    const next = { following: !st.following, followers: Math.max(0, st.followers + (st.following ? -1 : 1)) };
    setSt(next); setBusy(true);
    try {
      const r = await api<{ following: boolean; followers: number }>(`/soldiers/${soldier.slug}/follow`, { method: next.following ? 'POST' : 'DELETE' });
      setSt({ following: r.following, followers: r.followers });
      onChange?.(r.following, r.followers);
    } catch (e) {
      setSt(prev);
      toast((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <button type="button" className={`btn sm follow ${st.following ? '' : 'pri'} ${busy ? 'busy' : ''}`} aria-pressed={st.following} onClick={toggle}>
      {st.following ? '✓ Стежу' : '＋ Стежити'} <span className="mu xs">· {st.followers}</span>
    </button>
  );
}
