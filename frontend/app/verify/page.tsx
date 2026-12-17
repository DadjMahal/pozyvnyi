'use client';
import { useRouter } from 'next/navigation';
import type { ChangeEvent } from 'react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const FRONTS = ['Не вказувати', 'Східний напрямок', 'Південний напрямок', 'Північний напрямок'];

/** Спрощена верифікація: позивний + напрямок + спеціальність + селфі у військовій формі. */
export default function VerifyPage() {
  const router = useRouter();
  const { user, ready, refresh } = useAuth();
  const [f, setF] = useState({ callsign: '', role_title: '', front: 'Не вказувати', referrer_code: '' });
  const [selfie, setSelfie] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user || user.role !== 'soldier') router.replace('/join');
    else if (user.soldier && user.soldier.status !== 'draft' && user.soldier.status !== 'rejected') router.replace('/cabinet');
    else setF((x) => ({ ...x, callsign: x.callsign || user.soldier?.callsign || '' }));
  }, [ready, user, router]);

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setErr('');
    if (!f.callsign) return setErr('Вкажіть позивний');
    if (!selfie) return setErr('Додайте селфі у військовій формі');
    setBusy(true);
    const form = new FormData();
    Object.entries(f).forEach(([k, v]) => v && form.append(k, v));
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
          <label>Позивний<input value={f.callsign} onChange={set('callsign')} maxLength={40} /></label>
          <label>Спеціальність<input value={f.role_title} onChange={set('role_title')} placeholder="Оператор БпЛА, медик, сапер…" /></label>
          <label>Напрямок<select value={f.front} onChange={set('front')}>{FRONTS.map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className={`drop ${selfie ? 'ok' : ''}`}>
            <input type="file" hidden accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} />
            <span style={{ fontSize: 48 }}>{selfie ? '✓' : '🪖'}</span>
            <span className="mono">{selfie ? `✓ ${selfie.name}` : 'Селфі у військовій формі'}</span>
            <span className="mono">JPG · PNG до 10 МБ</span>
          </label>
          <label>Код поручителя <span className="mu">(необов&apos;язково, +довіра)</span><input value={f.referrer_code} onChange={set('referrer_code')} placeholder="Код від верифікованого побратима" /></label>
          {err && <div className="err">{err}</div>}
          <button className="btn pri wide" disabled={busy} onClick={submit}>{busy ? 'Надсилаємо…' : 'Надіслати на перевірку'}</button>
          <p className="mu sm">Селфі бачить лише модератор: зберігається в закритому сховищі й видаляється через 30 днів після перевірки.</p>
        </>}
      </div>
    </div>
  );
}
