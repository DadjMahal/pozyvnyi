'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import Modal from './Modal';
import { PostComposer, ReportComposer } from './profile/Composers';

type View = 'menu' | 'post' | 'tweet' | 'report';

/** Шторка «＋» на телефоні. Контент створюють військові: донатер бачить лише шляхи до перегляду. */
export default function CreateSheet({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [view, setView] = useState<View>('menu');
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);
  const soldier = user?.role === 'soldier';

  async function go(v: View) {
    if (!me) {
      setBusy(true);
      try { setMe(await api<Me>('/me/soldier')); }
      catch (e) { toast((e as Error).message); onClose(); return; }
      finally { setBusy(false); }
    }
    setView(v);
  }

  if (view !== 'menu' && me) {
    if (view === 'report') return <ReportComposer s={me} onClose={onClose} onDone={() => {}} />;
    return <PostComposer s={me} short={view === 'tweet'} onClose={onClose} onDone={() => {}} />;
  }

  return (
    <Modal title="Створити" onClose={onClose}>
      {!user ? (
        <p className="mu">Щоб створювати, <Link href="/join">увійдіть</Link>.</p>
      ) : soldier ? (
        <div className="csheet">
          <button disabled={busy} onClick={() => go('post')}><span className="ci">📸</span><span>Фото або відео<small>камера чи галерея, до 6 файлів</small></span></button>
          <button disabled={busy} onClick={() => go('tweet')}><span className="ci">✍️</span><span>Твіт<small>одна думка до 280 символів</small></span></button>
          <button disabled={busy} onClick={() => go('report')}><span className="ci">🧾</span><span>Звіт по збору<small>чеки і фото — піднімає довіру</small></span></button>
          <Link href="/cabinet?tab=content" onClick={onClose}><span className="ci">🎯</span><span>Новий збір<small>у кабінеті: «Про мене та збори»</small></span></Link>
          <Link href="/cabinet?tab=stream" onClick={onClose}><span className="ci">📅</span><span>Анонс стріму<small>дата, платформа, посилання</small></span></Link>
        </div>
      ) : (
        <div className="csheet">
          <Link href="/" onClick={onClose}><span className="ci">🔎</span><span>Знайти військових<small>стежте і підтримуйте</small></span></Link>
          <Link href="/feed" onClick={onClose}><span className="ci">📰</span><span>Моя стрічка<small>пости тих, за ким ви стежите</small></span></Link>
        </div>
      )}
    </Modal>
  );
}
