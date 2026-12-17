'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function Header() {
  const { user, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  // лого: авторизований → своя сторінка, гість → головна
  const logoHref = user?.soldier?.slug ? `/${user.soldier.slug}` : '/';
  return (
    <header className="top">
      <Link className="logo" href={logoHref}><i />ПОЗИВНИЙ</Link>
      <nav>
        <Link className={path === '/' ? 'on' : ''} href="/">Огляд</Link>
        <Link className={path === '/trust' ? 'on' : ''} href="/trust">Довіра</Link>
        {user ? (
          <>
            {user.role === 'soldier' && <Link className={path.startsWith('/cabinet') ? 'on' : ''} href="/cabinet">Кабінет</Link>}
            <button className="ghost" title="Вийти" onClick={async () => { await signOut(); router.push('/'); }}>{user.name} ⏻</button>
          </>
        ) : (
          <Link className="btn pri sm" href="/join">Увійти</Link>
        )}
      </nav>
    </header>
  );
}
