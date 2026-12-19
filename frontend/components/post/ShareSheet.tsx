'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { copyText } from '@/lib/format';
import { useToast } from '@/lib/toast';
import Modal from '../Modal';

/** Шеринг публікації: системна шторка телефона, месенджери, соцмережі, копіювання. Лічильник — один раз на сесію. */
export default function ShareSheet({ postId, url, text, onShared, onClose }: { postId: number; url: string; text: string; onShared?: () => void; onClose: () => void }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const counted = useRef(false);
  const count = () => {
    if (counted.current) return;
    counted.current = true;
    onShared?.();
    api(`/posts/${postId}/share`, { method: 'POST' }).catch(() => {});
  };

  const e = encodeURIComponent;
  const links: [string, string][] = [
    ['Telegram', `https://t.me/share/url?url=${e(url)}&text=${e(text)}`],
    ['X', `https://twitter.com/intent/tweet?url=${e(url)}&text=${e(text)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`],
    ['Viber', `viber://forward?text=${e(`${text} ${url}`)}`],
    ['WhatsApp', `https://wa.me/?text=${e(`${text} ${url}`)}`],
  ];
  const canNative = typeof navigator !== 'undefined' && 'share' in navigator;

  async function nativeShare() {
    try { await navigator.share({ title: text, text, url }); count(); onClose(); } catch { /* скасовано */ }
  }
  async function copy() {
    if (await copyText(url)) { setCopied(true); count(); toast('Посилання скопійовано'); }
    else toast('Не вдалося скопіювати');
  }

  return (
    <Modal title="Поділитися" onClose={onClose}>
      <div className="sharegrid">
        {canNative && <button className="sharebtn" onClick={nativeShare}>↗ Усі застосунки</button>}
        {links.map(([n, h]) => (
          <a key={n} className="sharebtn" href={h} target="_blank" rel="noopener noreferrer" onClick={count}>{n}</a>
        ))}
        <button className="sharebtn" onClick={copy}>{copied ? '✓ Скопійовано' : '⧉ Копіювати посилання'}</button>
      </div>
      <p className="mu xs">Посилання веде на публікацію на ПОЗИВНОМУ.</p>
    </Modal>
  );
}
