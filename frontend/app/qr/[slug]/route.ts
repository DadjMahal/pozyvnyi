import QRCode from 'qrcode';

export const runtime = 'nodejs';

/** QR сторінки військового (SVG). Для ПК-глядачів і сцени; на телефоні зручніше посилання. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clean = slug.replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const svg = await QRCode.toString(`${origin}/${clean}`, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } });
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' } });
}
