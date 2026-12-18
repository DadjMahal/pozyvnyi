'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
  </svg>
);

/** Вхід або реєстрація однією дією: Google в один клік, або e-mail/телефон + пароль (акаунт створиться сам) */
export default function JoinPage() {
  const router = useRouter();
  const { user, ready, signIn } = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<'' | 'form' | 'google'>('');

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('oauth_error');
    if (e) setErr(`Вхід через ${e.split(':')[0] === 'google' ? 'Google' : 'Дію'} не вдався: ${e.split(':').slice(1).join(':')}`);
  }, []);

  useEffect(() => { // уже в системі — сюди не треба
    if (ready && user && !user.needsRole) router.replace(user.soldier?.slug ? `/${user.soldier.slug}` : '/');
  }, [ready, user, router]);

  const valid = /\S+@\S+\.\S+/.test(login) || login.replace(/\D/g, '').length >= 10;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!valid || !password || busy) return;
    setBusy('form'); setErr('');
    try {
      const r = await api<{ token: string; user: User; created: boolean }>('/auth/quick', { method: 'POST', json: { login, password } });
      signIn(r.token, r.user);
      if (r.user.needsRole) router.replace('/onboard');
      else router.replace(r.user.soldier?.slug ? `/${r.user.soldier.slug}` : '/');
    } catch (ex) { setErr((ex as Error).message); setBusy(''); }
  }

  return (
    <div className="narrow tac join">
      <h1 style={{ fontSize: 'clamp(30px,7vw,40px)' }}>Приєднуйся за хвилину</h1>
      <p className="mu" style={{ marginBottom: 22 }}>Один вхід — і ти з нами. Хто ти (донатер чи військовий) спитаємо одним тапом.</p>

      <a className={`btn pri wide join-oa${busy === 'google' ? ' is-busy' : ''}`} href="/api/auth/google/redirect" onClick={() => setBusy('google')} aria-busy={busy === 'google'}>
        {busy === 'google' ? <i className="spinner" /> : <GoogleLogo />} Продовжити з Google
      </a>

      <div className="orline"><span>або</span></div>

      <form className="card pad form" onSubmit={submit} style={{ textAlign: 'left' }}>
        <label>E-mail або телефон
          <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" inputMode="email" placeholder="you@mail.com або +380…" />
        </label>
        <label>Пароль
          <span className="pwd">
            <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="мін. 8 символів для нового акаунта" />
            <button type="button" className="ghostbtn" onClick={() => setShow(!show)} aria-label={show ? 'Сховати пароль' : 'Показати пароль'}>{show ? '🙈' : '👁'}</button>
          </span>
        </label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className={`btn pri wide${busy === 'form' ? ' is-busy' : ''}`} type="submit" disabled={!valid || !password || !!busy}>
          {busy === 'form' ? <><i className="spinner" />Входимо…</> : 'Продовжити'}
        </button>
        <p className="mu xs c">Немає акаунта — створимо автоматично. Є — просто увійдете.</p>
      </form>

      <button className="btn wide join-oa soon" disabled title="Скоро: потрібен договір з Мінцифри (Дія.ID)">
        🇺🇦 Продовжити з Дією <span className="soonbadge">скоро</span>
      </button>
    </div>
  );
}
