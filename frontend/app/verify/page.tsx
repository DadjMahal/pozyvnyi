'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';

/** Верифікація: селфі + код поручителя. Дані (позивний/спеціальність/напрямок) — у «Про мене». */
export default function VerifyPage() {
  const router = useRouter();
  const { user, ready, refresh } = useAuth();
  const [referrerCode, setReferrerCode] = useState('');
  const [selfie, setSelfie] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const s = user?.soldier;
  const missing: string[] = [];
  if (s) {
    if (!s.callsign) missing.push('позивний');
    if (!s.roleTitle) missing.push('спеціальність');
    if (!s.front) missing.push('напрямок');
  }

  useEffect(() => {
    if (!ready) return;
    if (!user || user.role !== 'soldier') router.replace('/join');
    else if (s && s.status !== 'draft' && s.status !== 'rejected') router.replace('/cabinet');
  }, [ready, user, s, router]);

  async function submit() {
    setErr('');
    if (missing.length) return setErr(`Спершу заповніть: ${missing.join(', ')} — у кабінеті «Про мене та збіри»`);
    if (!selfie) return setErr('Додайте селфі у військовій формі');
    setBusy(true);
    const form = new FormData();
    if (referrerCode.trim()) form.append('referrer_code', referrerCode.trim().toUpperCase());
    form.append('selfie', selfie);
    try {
      await api('/me/verification', { method: 'POST', form });
      await refresh();
      setSent(true);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="narrow">
      <span className="mono">[ Верифікація військового ]</span>
      <div className="card pad form">
        {sent ? <div className="thx">
          <div className="salute">📨</div><h2>ЗАЯВКУ НАДІСЛАНО</h2>
          <p className="mu">Модератор перевірить селфі протягом 24 годин. Тим часом налаштуйте сторінку і підключіть банку monobank.</p>
          <button className="btn pri wide" onClick={() => router.push('/cabinet?tab=mono')}>До кабінету →</button>
        </div> : <>
          <h2>Одне селфі — і ви верифікуєтесь</h2>
          <p className="mu sm" style={{ marginBottom: 14 }}>Верифікація добровільна: підтверджений профіль отримує знак ✓ і вищу довіру донатерів.</p>

          {missing.length > 0 ? (
            <div className="alert">
              <span>Спершу заповніть: <b>{missing.join(', ')}</b> — у кабінеті, вкладка «Про мене та збіри».</span>
              <Link className="btn sm" href="/cabinet?tab=content">Заповнити →</Link>
            </div>
          ) : (
            <div className="row"><span className="tag ok">✓ Дані профілю заповнені</span></div>
          )}

          <label className={`drop ${selfie ? 'ok' : ''}`}>
            <input type="file" hidden accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} />
            <span style={{ fontSize: 48 }}>{selfie ? '✓' : '🪖'}</span>
            <span className="mono">{selfie ? `✓ ${selfie.name}` : 'Селфі у військовій формі'}</span>
            <span className="mono">JPG · PNG до 10 МБ</span>
          </label>
          <label>Код поручителя <span className="mu">(необов&apos;язково, +довіра)</span><input value={referrerCode} onChange={(e) => setReferrerCode(e.target.value)} placeholder="Код від верифікованого побратима" maxLength={12} /></label>
          {err && <div className="err">{err}</div>}
          <button className="btn pri wide" disabled={busy || missing.length > 0 || !selfie} onClick={submit}>{busy ? 'Надсилаємо…' : 'Надіслати на перевірку'}</button>
          <p className="mu sm">Селфі бачить лише модератор: зберігається в закритому сховищі й видаляється через 30 днів після перевірки.</p>
        </>}
      </div>
    </div>
  );
}
