'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

/**
 * Вибір ролі одним тапом. Донатер — одразу готово. Військовий — позивний (підставлений з імені) → своя сторінка.
 */
export default function OnboardPage() {
  const router = useRouter();
  const { user, ready, signIn } = useAuth();
  const [role, setRole] = useState<'soldier' | 'donor' | ''>('');
  const [callsign, setCallsign] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/join');
    else if (!user.needsRole) router.replace(user.soldier?.slug ? `/${user.soldier.slug}` : '/');
    else setCallsign((c) => c || user.name);
  }, [ready, user, router]);

  async function confirm(r: 'soldier' | 'donor') {
    setBusy(true); setErr('');
    try {
      const res = await api<{ user: User }>('/auth/onboard', {
        method: 'POST',
        json: r === 'soldier' ? { role: r, callsign: callsign.trim(), role_title: roleTitle.trim() || undefined } : { role: r },
      });
      const t = localStorage.getItem('pz_token');
      if (t) signIn(t, res.user);
      // військовий — одразу на свою сторінку з чек-листом заповнення
      router.replace(res.user.soldier?.slug ? `/${res.user.soldier.slug}?welcome=1` : '/');
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="narrow">
      <h1 style={{ fontSize: 'clamp(28px,7vw,38px)' }}>Хто ви{user?.name ? `, ${user.name}` : ''}?</h1>
      <p className="mu" style={{ marginBottom: 18 }}>Один тап — і готово. Змінити можна через підтримку.</p>
      <div className="roles">
        <button className={`card role ${role === 'donor' ? 'on' : ''}`} disabled={busy} onClick={() => { setRole('donor'); confirm('donor'); }}>
          <span className="em">💛</span><b>Донатер</b>
          <span className="mu sm">Підтримувати, писати, стежити за звітами</span>
          {busy && role === 'donor' && <i className="spinner" />}
        </button>
        <button className={`card role ${role === 'soldier' ? 'on' : ''}`} disabled={busy} onClick={() => setRole('soldier')}>
          <span className="em">🪖</span><b>Військовослужбовець</b>
          <span className="mu sm">Своя сторінка: збори, контент, звіти, чат</span>
        </button>
      </div>
      {role === 'soldier' && (
        <form className="card pad form reveal" onSubmit={(e) => { e.preventDefault(); if (callsign.trim().length >= 2) confirm('soldier'); }}>
          <label>Позивний<input value={callsign} maxLength={40} autoFocus placeholder="напр. Грім" onChange={(e) => setCallsign(e.target.value)} /></label>
          <label>Спеціальність <span className="mu">(можна пізніше)</span><input value={roleTitle} maxLength={80} placeholder="сапер, медик, зв'язківець…" onChange={(e) => setRoleTitle(e.target.value)} /></label>
          {err && <div className="err">{err}</div>}
          <button type="submit" className={`btn pri wide${busy ? ' is-busy' : ''}`} disabled={busy || callsign.trim().length < 2}>
            {busy ? <><i className="spinner" />Створюємо сторінку…</> : 'Створити мою сторінку →'}
          </button>
          <p className="mu xs c">Верифікація — добровільна і пізніше: сторінка запрацює одразу.</p>
        </form>
      )}
      {role !== 'soldier' && err && <div className="err">{err}</div>}
    </div>
  );
}
