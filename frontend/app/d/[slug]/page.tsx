import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverApi } from '@/lib/server';
import { ini } from '@/lib/format';
import type { DonorPublic } from '@/lib/types';
import { Img } from '@/components/ui';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const u = await serverApi<DonorPublic>(`/users/${slug}`, 60);
  return { title: u ? `${u.name} · ПОЗИВНИЙ` : 'ПОЗИВНИЙ' };
}

/** Публічна сторінка донатера: видна, лише якщо він сам увімкнув публічність. */
export default async function DonorPage({ params }: Props) {
  const { slug } = await params;
  const u = await serverApi<DonorPublic>(`/users/${slug}`, 30);
  if (!u) notFound();
  return (
    <div className="narrow c">
      <section className="card donorcard">
        <span className="av">{u.avatarUrl ? <Img src={u.avatarUrl} alt={u.name} /> : ini(u.name)}</span>
        <h1 style={{ fontSize: 26 }}>{u.name}</h1>
        <span className="mono">{u.role === 'soldier' ? 'Військовий · донатер' : 'Донатер'}{u.since ? ` · з ${u.since}` : ''}</span>
        {u.bio && <p className="bio">{u.bio}</p>}
        <div className="mu sm">Стежить за військовими: {u.followingCount}</div>
        {u.soldier && <Link className="btn sm" href={`/${u.soldier.slug}`}>Сторінка: {u.soldier.callsign} →</Link>}
      </section>
      <p className="mu xs" style={{ marginTop: 12 }}>Донатери не стежать одне за одним — увага йде до контенту військових.</p>
    </div>
  );
}
