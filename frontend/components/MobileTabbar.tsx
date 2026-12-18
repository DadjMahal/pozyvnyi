'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { openChat } from '@/lib/chat';
import { useAuth } from '@/lib/auth';
import CreateSheet from './CreateSheet';

/** Нижня навігація на телефоні: Огляд, Стрічка, створити, чати, я. Ховається, коли відкрито чат. */
export default function MobileTabbar() {
  const { user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [plus, setPlus] = useState(false);
  const on = (p: string) => ((p === '/' ? path === '/' : path.startsWith(p)) ? 'on' : '');

  return (
    <>
      <nav className="tabbar" aria-label="Навігація застосунку">
        <Link href="/" className={on('/')}><span className="ti2">🧭</span>Огляд</Link>
        <Link href="/feed" className={on('/feed')}><span className="ti2">📰</span>Стрічка</Link>
        <button className="plus" aria-label="Створити" onClick={() => (user ? setPlus(true) : router.push('/join'))}>＋</button>
        <button onClick={() => (user ? openChat() : router.push('/join'))}><span className="ti2">💬</span>Чати</button>
        <Link href={user ? '/cabinet' : '/join'} className={on('/cabinet')}><span className="ti2">👤</span>{user ? 'Я' : 'Вхід'}</Link>
      </nav>
      {plus && <CreateSheet onClose={() => setPlus(false)} />}
    </>
  );
}
