'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import Header from './Header';
import LiveTicker from './LiveTicker';
import MobileTabbar from './MobileTabbar';

// чат і форма відгуку не потрібні для першого екрана — вантажимо окремими чанками після гідрації
const ChatDock = dynamic(() => import('./ChatDock'), { ssr: false });
const Feedback = dynamic(() => import('./Feedback'), { ssr: false });

/** Шапка, стрічка, чат-док, нижня навігація і футер — усюди, крім оверлея для стрімів (там лише сам віджет) */
export default function Chrome({ children }: { children: ReactNode }) {
  if (usePathname().startsWith('/overlay')) return <>{children}</>;
  return (
    <>
      <Header />
      <LiveTicker />
      <main>{children}</main>
      <footer className="bottom"><span className="mono">ПОЗИВНИЙ · ми не приймаємо платежі — гроші йдуть напряму в банки військових</span></footer>
      <ChatDock />
      <Feedback />
      <MobileTabbar />
    </>
  );
}
