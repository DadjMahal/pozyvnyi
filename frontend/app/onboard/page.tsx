'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

/**
 * Вибір ролі для новачків після OAuth (Google / Дія).
 * Тут саме тому воно: OAuth не знає, хто ти — військовий чи донатер.
 */
export default function OnboardPage() {
  const router = useRouter();
  const { user, signIn } = useAuth();
  const [role, setRole] = useState<'soldier' | 'donor' | ''>('');
  const [step, setStep] = useState<1 | 2>(1);
  const [callsign, setCallsign] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function confirm() {
    if (!role) return;
    setBusy(true); setErr('');
    try {
      const r = await api<{ user: User }>('/auth/onboard', {
        method: 'POST',
        json: role === 'soldier' ? { role, callsign, role_title: roleTitle } : { role },
      });
      const t = typeof window !== 'undefined' ? localStorage.getItem('pz_token') : null;
      if (t) signIn(t, r.user); // токен уже в нас — не чіпаємо
      if (r.user.role === 'soldier') { const me = await api<{ slug: string }>('/soldier').catch(() => null); router.replace(me?.slug ? `/${me.slug}` : '/cabinet'); }
      else router.replace('/');
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="narrow">
      <h1 style={{ fontSize: 38 }}>Хто ви, {user?.name ?? 'друже'}?</h1>
      <p className="mu" style={{ marginBottom: 18 }}>Це можна буде змінити пізніше через підтримку.</p>
      <div className="roles">
        <button className={`card role ${role === 'soldier' ? 'on' : ''}`} onClick={() => setRole('soldier')}>
          <span className="em">🪖</span><b>Військовослужбовець</b>
          <span className="mu sm">Сторінка зборів, контент, звіти, чат</span>
        </button>
        <button className={`card role ${role === 'donor' ? 'on' : ''}`} onClick={() => setRole('donor')}>
          <span className="em">💛</span><b>Донатер</b>
          <span className="mu sm">Підтримуйте, пишіть, стежте за звітами</span>
        </button>
      </div>
      {step === 1 ? (
        <>
          {err && <div className="err">{err}</div>}
          <button className="btn pri wide" style={{ marginTop: 16 }} disabled={!role} onClick={() => (role === 'soldier' ? setStep(2) : confirm())}>
            {role === 'soldier' ? 'Далі →' : busy ? 'Готуємо профіль…' : 'Все готово'}
          </button>
        </>
      ) : (
        <>
          <h2 style={{ fontSize: 26 }}>Позивний і професія</h2>
          <p className="mu sm" style={{ marginBottom: 14 }}>Це можна змінити будь-коли в кабінеті — «Про себе».</p>
          <div className="card pad" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label>Позивний<input value={callsign} maxLength={40} placeholder="напр. Грім" onChange={(e) => setCallsign(e.target.value)} /></label>
            <label>Професія / спеціальність<input value={roleTitle} maxLength={80} placeholder="напр. сапер, медик, зв'язківець" onChange={(e) => setRoleTitle(e.target.value)} /></label>
          </div>
          {err && <div className="err">{err}</div>}
          <button className="btn pri wide" style={{ marginTop: 16 }} disabled={busy || callsign.trim().length < 2} onClick={confirm}>
            {busy ? 'Готуємо профіль…' : 'Створити сторінку →'}
          </button>
        </>
      )}
    </div>
  );
}
