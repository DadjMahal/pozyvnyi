'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

/**
 * Повернення з OAuth (Google / Дія). Токен приходить у фрагменті URL (#),
 * щоб він не потрапляв у логи сервера й проксі.
 */
export default function OAuthCallbackPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [err, setErr] = useState('');
  const started = useRef(false); // одна спроба на монтування (StrictMode / ререндери не перезапускають)

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const token = hash.get('token');
    if (!token) { setErr('Токен не передано'); return; }

    (async () => {
      try {
        // підтверджуємо токен і отримуємо профіль
        const me = await api<User>('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
        signIn(token, me);
        if (me.needsRole) { router.replace('/onboard'); return; } // новачок: спершу вибір ролі
        router.replace(me.soldier?.slug ? `/${me.soldier.slug}` : '/');
      } catch (e) {
        setErr((e as Error).message || 'Не вдалося підтвердити вхід');
      }
    })();
  }, [router, signIn]);

  return (
    <div className="narrow" style={{ textAlign: 'center', paddingTop: 60 }}>
      {err ? (
        <>
          <h1>Вхід не вдався</h1>
          <p className="err">{err}</p>
          <a className="btn pri" href="/join">Спробувати ще раз</a>
        </>
      ) : (
        <div className="col" style={{ alignItems: 'center' }}><div className="spin" /><p className="mu">Входимо…</p></div>
      )}
    </div>
  );
}
