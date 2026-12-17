import QRCode from 'qrcode';
import { serverApi } from '@/lib/api';
import type { Soldier } from '@/lib/types';

export const runtime = 'nodejs';

/**
 * Прозорий оверлей для стріму (OBS / TikTok Live Studio → Browser Source).
 * ?accent=RRGGBB&size=1..2&qr=0|1&text=... — кастомізація.
 */
export default async function OverlayPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params;
  const q = await searchParams;
  const s = await serverApi<Soldier>(`/soldiers/${slug}`, 30);
  if (!s) return <div style={{ color: '#fff' }}>not found</div>;

  const accent = typeof q.accent === 'string' && /^#?[0-9a-fA-F]{6}$/.test(q.accent) ? (q.accent[0] === '#' ? q.accent : `#${q.accent}`) : (s.design.accent || '#d6c47c');
  const scale = Math.min(2, Math.max(0.7, Number(q.size ?? 1)));
  const showQr = q.qr !== '0';
  const text = typeof q.text === 'string' ? q.text.slice(0, 90) : '';
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const link = `${origin}/${s.slug}`;
  const qr = await QRCode.toString(link, { type: 'svg', margin: 0, color: { dark: accent, light: '#00000000' } });

  const goal = s.goals.find((g) => !g.closed) ?? s.goals[0];
  const pct = goal && goal.target ? Math.min(100, Math.round((goal.raised / goal.target) * 100)) : 0;

  return (
    <div style={{ background: 'transparent' }}>
      {/* оверлей має бути без хедеру/тикера/дока і з прозорим тлом для OBS */}
      <style>{'html,body{background:transparent!important}header.top,.liveticker,.dock-fab,.dock{display:none!important}'}</style>
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: 420, background: 'rgba(10,12,8,.92)', border: `2px solid ${accent}`, borderRadius: 16, color: '#e9e6da', fontFamily: 'Arial, sans-serif', padding: 18, display: 'flex', gap: 14 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 46, height: 46, borderRadius: 99, background: accent, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 20 }}>{(s.callsign ?? '?')[0]}</div>
            <div>
              <div style={{ fontWeight: 900, fontSize: 20 }}>{s.callsign}</div>
              <div style={{ fontSize: 11, color: '#8a8f78' }}>{s.front ?? ''}{s.status === 'verified' ? ' · ✓' : ''}</div>
            </div>
          </div>
          {goal && (
            <div>
              <div style={{ fontSize: 12, color: '#8a8f78' }}>{goal.urgent ? '🔥 ТЕРМІНОВО: ' : ''}{goal.title}</div>
              <div style={{ height: 10, background: '#242a1c', borderRadius: 99, overflow: 'hidden', marginTop: 4 }}>
                <div style={{ width: `${pct}%`, background: accent, height: '100%' }} />
              </div>
              <div style={{ fontSize: 11, marginTop: 3 }}>{pct}% зібрано</div>
            </div>
          )}
          <div style={{ fontSize: 13, color: accent, fontWeight: 700 }}>{text || 'Підтримай прямо зараз 👇'}</div>
          <div style={{ fontSize: 11, color: '#8a8f78' }}>Підписники: {Object.values(s.followers).reduce((a, b) => a + b, 0)}</div>
        </div>
        {showQr && <div style={{ width: 92, flex: '0 0 auto', textAlign: 'center' }} dangerouslySetInnerHTML={{ __html: qr }} />}
      </div>
    </div>
  );
}
