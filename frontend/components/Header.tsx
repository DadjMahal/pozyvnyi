'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { ini } from '@/lib/format';

export default function Header() {
  const { user, ready, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const mine = user?.soldier?.slug;
  const on = (p: string) => (p === '/' ? path === '/' : path.startsWith(p)) ? 'on' : '';
  return (
    <header className="top">
      <Link className="logo" href={mine ? `/${mine}` : '/'} aria-label="ПОЗИВНИЙ — на головну"><i /><span>ПОЗИВНИЙ</span></Link>
      <nav aria-label="Основна навігація">
        <Link className={on('/')} href="/"><span className="nico">🧭</span><span className="ntx">Огляд</span></Link>
        <Link className={on('/trust')} href="/trust"><span className="nico">🛡</span><span className="ntx">Довіра</span></Link>
        {!ready ? <span className="sk" style={{ width: 70, height: 28 }} /> : user ? (
          <>
            <Link className={on('/cabinet')} href="/cabinet"><span className="nico">⚙</span><span className="ntx">{user.role === 'soldier' ? 'Кабінет' : 'Мої донати'}</span></Link>
            {mine && <Link className={`hav ${path === `/${mine}` ? 'on' : ''}`} href={`/${mine}`} title="Моя сторінка">{user.soldier?.avatarUrl ? <img src={user.soldier.avatarUrl} alt="" /> : ini(user.soldier?.callsign ?? user.name)}</Link>}
            <button className="ghost" title="Вийти" aria-label="Вийти" onClick={async () => { await signOut(); router.push('/'); }}>⏻</button>
          </>
        ) : (
          <Link className="btn pri sm" href="/join">Увійти</Link>
        )}
      </nav>
    </header>
  );
}
