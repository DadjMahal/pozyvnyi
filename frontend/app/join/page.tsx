'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

export default function JoinPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [role, setRole] = useState<'soldier' | 'donor'>('soldier');
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setErr('');
    try {
      const r = mode === 'register'
        ? await api<{ token: string; user: User }>('/auth/register', { method: 'POST', json: { name, login, password, role } })
        : await api<{ token: string; user: User }>('/auth/login', { method: 'POST', json: { login, password } });
      signIn(r.token, r.user);
      // верифікація добровільна: одразу ведемо заповнювати профіль
      if (r.user.role === 'soldier') router.push('/cabinet');
      else router.push('/');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="narrow">
      <div className="seg" style={{ marginBottom: 18 }}>
        <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Реєстрація</button>
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Вхід</button>
      </div>
      {mode === 'register' && (
        <>
          <h1 style={{ fontSize: 38 }}>Хто ви?</h1>
          <div className="roles">
            <button className={`card role ${role === 'soldier' ? 'on' : ''}`} onClick={() => setRole('soldier')}><span className="em">🪖</span><b>Військовослужбовець</b><span className="mu sm">Сторінка зборів, контент, звіти, чат</span></button>
            <button className={`card role ${role === 'donor' ? 'on' : ''}`} onClick={() => setRole('donor')}><span className="em">💛</span><b>Донатер</b><span className="mu sm">Підтримуйте, пишіть, стежте за звітами</span></button>
          </div>
        </>
      )}
      <div className="card pad form">
        {mode === 'register' && <label>{role === 'soldier' ? 'Позивний' : "Нік або ім'я"}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>}
        <label>Телефон або e-mail<input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" /></label>
        <label>Пароль<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onKeyDown={(e) => e.key === 'Enter' && submit()} /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn pri wide" disabled={busy} onClick={submit}>{mode === 'login' ? 'Увійти' : 'Створити акаунт'}</button>

        <div className="hr" style={{ margin: '16px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ flex: 1, borderTop: '1px solid var(--line, #ccc)' }} />
          <span className="mu sm">або швидко</span>
          <span style={{ flex: 1, borderTop: '1px solid var(--line, #ccc)' }} />
        </div>
        <button className="btn wide" onClick={() => { window.location.href = '/api/auth/google/redirect'; }}>
          Продовжити з Google
        </button>
        <button className="btn wide" style={{ marginTop: 8 }} onClick={() => { window.location.href = '/api/auth/diia/redirect'; }}>
          Продовжити з Дією
        </button>
        <p className="mu sm" style={{ marginTop: 8 }}>
          Дія працює у тестовому режимі: повна інтеграція — після договору з Мінцифри (Дія.ID).
        </p>
      </div>
    </div>
  );
}
