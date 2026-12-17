import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import LiveTicker from '@/components/LiveTicker';
import ChatDock from '@/components/ChatDock';

export const metadata: Metadata = {
  title: 'ПОЗИВНИЙ — донат напряму військовим',
  description: 'Верифіковані військові, їхній контент і збори. Гроші — напряму в банку monobank, кожна гривня зі звітом.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <body>
        <Providers>
          <Header />
          <LiveTicker />
          <ChatDock />
          <main>{children}</main>
          <footer className="bottom"><span className="mono">ПОЗИВНИЙ · ми не приймаємо платежі — гроші йдуть напряму в банки військових</span></footer>
        </Providers>
      </body>
    </html>
  );
}
