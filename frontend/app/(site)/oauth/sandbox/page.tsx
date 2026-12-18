'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

/**
 * SANDBOX-екран входу через Дію.
 * Реальна інтеграція (Дія.ID / «Антибот») вимагає договору приєднання з Мінцифри
 * (https://ca.diia.gov.ua). Цей екран імітує крок авторизації в застосунку Дія,
 * щоб потік redirect → авторизація → callback → токен був прожитий кінцево.
 */
export default function DiiaSandboxPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    // без state від бекенду на цю сторінку заходити ніхто не має
    if (!new URLSearchParams(window.location.search).get('state')) router.replace('/join');
  }, [router]);

  async function confirm() {
    setBusy(true); setErr('');
    try {
      const r = await api<{ token: string; user: User }>('/auth/diia/sandbox', {
        method: 'POST', json: { name: name || undefined },
      });
      signIn(r.token, r.user);
      router.replace(r.user.needsRole ? '/onboard' : r.user.soldier?.slug ? `/${r.user.soldier.slug}` : '/');
    } catch (e) {
      setErr((e as Error).message || 'Не вдалося увійти');
    } finally { setBusy(false); }
  }

  return (
    <div className="narrow" style={{ textAlign: 'center', paddingTop: 40 }}>
      <div className="card pad" style={{ maxWidth: 420, margin: '0 auto' }}>
        <div style={{ fontSize: 42 }}>🇺🇦</div>
        <h1 style={{ fontSize: 26, margin: '8px 0 4px' }}>Дія · авторизація</h1>
        <p className="mu sm" style={{ marginBottom: 18 }}>
          <b>Тестовий режим.</b> У реальному застосунку Дія тут буде підтвердження особи
          (Дія.Підпис / Дія.ID). Повна інтеграція — після договору з Мінцифри.
        </p>
        <label style={{ textAlign: 'left' }}>Ім&apos;я (для тестового профілю)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Наприклад: Тарас" />
        </label>
        {err && <div className="err">{err}</div>}
        <button className="btn pri wide" style={{ marginTop: 12 }} disabled={busy} onClick={confirm}>
          {busy ? 'Перевіряємо…' : 'Підтвердити через Дію.Підпис'}
        </button>
        <a href="/join" className="mu sm" style={{ display: 'block', marginTop: 12 }}>← назад до входу</a>
      </div>
    </div>
  );
}
