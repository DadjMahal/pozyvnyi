import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import Providers from '@/components/Providers';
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

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b0d09',
};

/** Кореневий layout — мінімальний: оверлей для стріму рендериться без шапки/чатів/тикера */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
