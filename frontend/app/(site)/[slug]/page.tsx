import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProfileView from '@/components/profile/ProfileView';
import { serverApi } from '@/lib/api';
import type { Soldier } from '@/lib/types';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ welcome?: string }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  const s = await serverApi<Soldier>(`/soldiers/${slug}`, 60);
  if (!s) return { title: 'ПОЗИВНИЙ' };
  const title = `${s.callsign} — ${s.roleTitle ?? 'військовий'} · ПОЗИВНИЙ`;
  const img = s.shareUrl ?? `/og/${slug}`;
  return {
    title,
    description: s.bio ?? undefined,
    openGraph: { title, description: s.bio ?? undefined, images: [{ url: img, width: 1200, height: 630 }], type: 'profile' },
    twitter: { card: 'summary_large_image', title, images: [img] },
  };
}

export default async function SoldierPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { welcome } = await searchParams;
  const s = await serverApi<Soldier>(`/soldiers/${slug}`, 30);
  if (!s) notFound();
  return <ProfileView initial={s} welcome={welcome === '1'} />;
}
