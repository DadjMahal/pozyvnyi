import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProfileView from '@/components/profile/ProfileView';
import { fetchSoldier } from '@/lib/server';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: s } = await fetchSoldier(slug);
  if (!s) return {};
  const title = `${s.callsign} — ${s.roleTitle ?? 'військовий'}`; // «· ПОЗИВНИЙ» додає шаблон у layout
  const img = s.shareUrl ?? `/og/${slug}`;
  return {
    title,
    description: s.bio ?? undefined,
    alternates: { canonical: `/${s.slug}` },
    openGraph: { title, description: s.bio ?? undefined, images: [{ url: img, width: 1200, height: 630 }], type: 'profile' },
    twitter: { card: 'summary_large_image', title, images: [img] },
  };
}

export default async function SoldierPage({ params }: Props) {
  const { slug } = await params;
  const { data: s, status } = await fetchSoldier(slug);
  if (status === 404) notFound();
  // бекенд недоступний — показуємо «спробувати ще», а не кешуємо хибну 404
  if (!s) throw new Error('profile unavailable');
  return <ProfileView initial={s} />;
}
