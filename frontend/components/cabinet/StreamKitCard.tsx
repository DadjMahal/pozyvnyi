'use client';
import Link from 'next/link';

/** Стрім-кіт — одна плашка для OBS, Streamlabs, TikTok Live Studio. Живе в налаштуваннях кабінету. */
export default function StreamKitCard({ slug }: { slug: string }) {
  return (
    <div className="card pad" style={{ marginBottom: 14 }}>
      <span className="mono">Стрім-кіт</span>
      <p className="mu sm" style={{ margin: '8px 0 12px' }}>Плашка для стрім-програм: вставте посилання як веб-джерело або браузер.</p>
      <Link className="btn pri" href={`/streamkit/${slug}`}>Відкрити Стрім-кіт ↗</Link>
    </div>
  );
}
