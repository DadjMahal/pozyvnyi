'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from '@/lib/api';

type Me = { name: string; role: string };
const NAV: [string, string, string?][] = [
  ['/', 'Дашборд'], ['/verifications', 'Верифікації', 'pendingVerifications'], ['/soldiers', 'Військові'],
  ['/donations', 'Донати', 'unmatched'], ['/intents', 'Наміри донатів'], ['/monobank', 'Підключення monobank', 'brokenConnections'],
  ['/reports', 'Звіти'], ['/complaints', 'Скарги', 'openComplaints'], ['/users', 'Користувачі'], ['/audit', 'Журнал дій'], ['/settings', 'Налаштування'],
];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!getToken()) { router.replace('/login'); return; }
    api<Me>('/auth/me').then((u) => {
      if (!['moderator', 'admin'].includes(u.role)) { setToken(null); router.replace('/login'); return; }
      setMe(u);
    }).catch(() => router.replace('/login'));
    api<Record<string, number>>('/admin/dashboard').then(setCounts).catch(() => {});
  }, [router, path]);

  if (!me) return null;
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo">ПОЗИВНИЙ <b>/ADMIN</b></div>
        {NAV.filter(([href]) => me.role === 'admin' || !['/users', '/settings'].includes(href)).map(([href, label, key]) => (
          <Link key={href} href={href} className={(href === '/' ? path === '/' : path.startsWith(href)) ? 'on' : ''}>
            {label}{key && counts[key] ? <span className="cnt">{counts[key]}</span> : null}
          </Link>
        ))}
        <div style={{ marginTop: 'auto' }} className="mono">{me.name} · {me.role}</div>
        <button className="btn" onClick={async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); setToken(null); router.replace('/login'); }}>Вийти</button>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
