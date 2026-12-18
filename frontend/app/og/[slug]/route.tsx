import { ImageResponse } from 'next/og';
import { fetchSoldier } from '@/lib/server';

export const runtime = 'nodejs';

// Кириличний статичний шрифт, тягнемо один раз на процес
let fontData: ArrayBuffer | null = null;
async function font(): Promise<ArrayBuffer | null> {
  if (!fontData) {
    try {
      const r = await fetch('https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSans/hinted/ttf/NotoSans-Bold.ttf');
      if (r.ok) fontData = await r.arrayBuffer();
    } catch { /* без мережі малюємо вбудованим шрифтом */ }
  }
  return fontData;
}

/** OG-картка військового 1200×630. Якщо вантажив свою мініатюру — редирект на неї. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: s } = await fetchSoldier(slug);
  if (!s) return new Response('not found', { status: 404 });
  if (s.shareUrl) return Response.redirect(s.shareUrl, 302);

  const goal = s.goals.find((g) => !g.closed);
  const accent = s.design.accent || '#d6c47c';
  const f = await font();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#0b0d09', color: '#e9e6da', padding: 60, flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ width: 110, height: 110, borderRadius: 999, background: '#181c13', border: `4px solid ${accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, color: accent }}>{(s.callsign ?? '?')[0]}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 64, fontWeight: 700 }}>{s.callsign}</div>
            <div style={{ fontSize: 30, color: '#8a8f78' }}>{[s.roleTitle, s.front].filter(Boolean).join(' · ') || 'військовий'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 30 }}>
          <div style={{ color: '#8a8f78' }}>{`pozyvnyi.ua/${s.slug}`}</div>
          {goal ? <div style={{ background: accent, color: '#111', padding: '10px 24px', borderRadius: 10, fontWeight: 700 }}>{goal.title}</div> : null}
        </div>
      </div>
    ),
    {
      width: 1200, height: 630,
      fonts: f ? [{ name: 'NotoSans', data: f, weight: 700, style: 'normal' }] : undefined, // порожній шрифт валив генерацію
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    },
  );
}
