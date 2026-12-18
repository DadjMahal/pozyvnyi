import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import LiveTicker from '@/components/LiveTicker';
import ChatDock from '@/components/ChatDock';
import Feedback from '@/components/Feedback';
import { serverApi } from '@/lib/api';

export async function generateMetadata(): Promise<Metadata> {
  const m = await serverApi<{ title: string; description: string; og: string }>('/meta', 300);
  const og = m?.og || '/og-default.png';
  return {
    title: { default: m?.title ?? 'ПОЗИВНИЙ — донат напряму військовим', template: '%s · ПОЗИВНИЙ' },
    description: m?.description ?? 'Верифіковані військові, їхній контент і збори.',
    openGraph: { type: 'website', siteName: 'ПОЗИВНИЙ', images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [og] },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <body>
        <Providers>
          <Header />
          <LiveTicker />
          <ChatDock />
          <Feedback />
          <main>{children}</main>
          <footer className="bottom"><span className="mono">ПОЗИВНИЙ · ми не приймаємо платежі — гроші йдуть напряму в банки військових</span></footer>
        </Providers>
      </body>
    </html>
  );
}
