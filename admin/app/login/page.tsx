'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, setToken } from '@/lib/api';

export default function Login() {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  async function submit() {
    setErr('');
    try {
      const r = await api<{ token: string }>('/auth/login', { method: 'POST', json: { login, password, client: 'admin' } });
      setToken(r.token); router.replace('/');
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="login card">
      <div className="mono">ПОЗИВНИЙ · адмінка</div>
      <input placeholder="E-mail" value={login} onChange={(e) => setLogin(e.target.value)} />
      <input type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      {err && <div className="err">{err}</div>}
      <button className="btn pri" onClick={submit}>Увійти</button>
    </div>
  );
}
