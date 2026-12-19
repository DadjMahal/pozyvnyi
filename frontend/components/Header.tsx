'use client';
import { confirmDialog } from './ConfirmDialog';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';

export default function Header() {
  const { user, ready, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const on = (p: string) => (path === p || (p !== '/' && path.startsWith(p)) ? 'on' : '');
  const mine = user?.soldier?.slug;
  return (
    <header className="top">
      <Link className="logo" href="/"><i />ПОЗИВНИЙ</Link>
      <nav>
        <Link className={`${on('/')} hide-s`} href="/">Огляд</Link>
        {user && <Link className={on('/feed')} href="/feed">Стрічка</Link>}
        <Link className={on('/trust')} href="/trust">Довіра</Link>
        {user ? (
          <>
            {mine && <Link className={on(`/${mine}`)} href={`/${mine}`}>Моя сторінка</Link>}
            <Link className={on('/cabinet')} href="/cabinet">Кабінет</Link>
            <button className={`ghost ${leaving ? 'busy' : ''}`} title={`Вийти (${user.name})`} aria-label="Вийти" disabled={leaving}
              onClick={async () => { if (!(await confirmDialog('Вийти з акаунта?', 'Вийти'))) return; setLeaving(true); await signOut(); setLeaving(false); router.push('/'); }}>⏻</button>
          </>
        ) : ready ? (
          <Link className="btn pri sm" href="/join">Увійти</Link>
        ) : <span className="sk" style={{ width: 76, height: 30 }} />}
      </nav>
    </header>
  );
}
