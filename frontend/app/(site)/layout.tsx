import type { ReactNode } from 'react';
import Header from '@/components/Header';
import LiveTicker from '@/components/LiveTicker';
import SiteExtras from '@/components/SiteExtras';

/** Оболонка сайту: шапка, live-стрічка, чат-док і фідбек (останні два — ліниво, лише в браузері) */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">До вмісту</a>
      <Header />
      <LiveTicker />
      <main id="main">{children}</main>
      <footer className="bottom"><span className="mono">ПОЗИВНИЙ · ми не приймаємо платежі — гроші йдуть напряму в банки військових</span></footer>
      <SiteExtras />
    </>
  );
}
