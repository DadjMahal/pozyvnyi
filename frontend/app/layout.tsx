import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import Providers from '@/components/Providers';
import Chrome from '@/components/Chrome';
import { API_URL } from '@/lib/api';
import { serverApi } from '@/lib/server';

export const viewport: Viewport = { themeColor: '#0b0d09', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export async function generateMetadata(): Promise<Metadata> {
  const m = await serverApi<{ title: string; description: string; og: string }>('/meta', 300);
  const og = m?.og || '/og-default.png';
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: { default: m?.title ?? 'ПОЗИВНИЙ — донат напряму військовим', template: '%s · ПОЗИВНИЙ' },
    description: m?.description ?? 'Верифіковані військові, їхній контент і збори.',
    openGraph: { type: 'website', siteName: 'ПОЗИВНИЙ', images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [og] },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <head>{/^https?:\/\//.test(API_URL) && <link rel="preconnect" href={new URL(API_URL).origin} crossOrigin="anonymous" />}</head>
      <body>
        <Providers><Chrome>{children}</Chrome></Providers>
      </body>
    </html>
  );
}
