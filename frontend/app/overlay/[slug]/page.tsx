import QRCode from 'qrcode';
import { fetchSoldier } from '@/lib/server';

export const runtime = 'nodejs';

type Q = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * Прозорий оверлей для стріму (OBS / TikTok Live Studio → Browser Source).
 * ?accent=RRGGBB&size=0.7..2&qr=0|1&text=... — кастомізація. Оновлюється сам кожні 30 с.
 */
export default async function OverlayPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Q> }) {
  const { slug } = await params;
  const q = await searchParams;
  const { data: s } = await fetchSoldier(slug);
  if (!s) return <div style={{ color: '#fff', font: '14px Arial, sans-serif' }}>Профіль не знайдено</div>;

  const hex = /^#?[0-9a-fA-F]{6}$/.test(one(q.accent)) ? `#${one(q.accent).replace('#', '')}` : (s.design.accent || '#d6c47c');
  const scale = Math.min(2, Math.max(0.7, Number(one(q.size) || 1)));
  const showQr = one(q.qr) !== '0';
  const text = one(q.text).slice(0, 90);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const qr = showQr ? await QRCode.toString(`${origin}/${s.slug}`, { type: 'svg', margin: 0, color: { dark: hex, light: '#00000000' } }) : '';

  const goal = s.goals.find((g) => !g.closed && g.urgent) ?? s.goals.find((g) => !g.closed) ?? null;
  const pct = goal && goal.target ? Math.min(100, Math.round((goal.raised / goal.target) * 100)) : 0;
  const last = s.supporters[0]; // «останній донат» — живий сюжет для стріму
  const followers = Object.values(s.followers).reduce((a, b) => a + b, 0);

  return (
    <div style={{ background: 'transparent' }}>
      <meta httpEquiv="refresh" content="30" />
      {/* оверлей має бути без хедеру/тикера/дока і з прозорим тлом для OBS */}
      <style>{'html,body{background:transparent!important}'}</style>
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: 420, background: 'rgba(10,12,8,.92)', border: `2px solid ${hex}`, borderRadius: 16, color: '#e9e6da', fontFamily: 'Arial, sans-serif', padding: 18, display: 'flex', gap: 14 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 46, height: 46, borderRadius: 99, background: hex, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 20, flex: 'none' }}>{(s.callsign ?? '?')[0]}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 900, fontSize: 20, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.callsign}</div>
              <div style={{ fontSize: 11, color: '#8a8f78' }}>{s.front ?? ''}{s.status === 'verified' ? ' · ✓' : ''}</div>
            </div>
          </div>
          {goal && (
            <div>
              <div style={{ fontSize: 12, color: '#8a8f78' }}>{goal.urgent ? '🔥 ТЕРМІНОВО: ' : ''}{goal.title}</div>
              <div style={{ height: 10, background: '#242a1c', borderRadius: 99, overflow: 'hidden', marginTop: 4 }}>
                <div style={{ width: `${pct}%`, background: hex, height: '100%' }} />
              </div>
              <div style={{ fontSize: 11, marginTop: 3 }}>{pct}% зібрано</div>
            </div>
          )}
          {last && <div style={{ fontSize: 12, color: '#e9e6da' }}>💛 {last.name} · {last.label}</div>}
          <div style={{ fontSize: 13, color: hex, fontWeight: 700 }}>{text || 'Підтримай прямо зараз 👇'}</div>
          {followers > 0 && <div style={{ fontSize: 11, color: '#8a8f78' }}>Підписники: {followers}</div>}
        </div>
        {showQr && <div style={{ width: 64, flex: '0 0 auto', alignSelf: 'center' }} dangerouslySetInnerHTML={{ __html: qr }} />}
      </div>
    </div>
  );
}
