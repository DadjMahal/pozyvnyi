'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import Modal from './Modal';

/** «Знайшли помилку чи є пропозиція?» — плаваюча кнопка + форма (йде в скарги адмінки). */
export default function Feedback() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      await api('/feedback', { method: 'POST', json: { body, contact: contact || undefined } });
      setOpen(false); setBody(''); setContact('');
      toast('Дякуємо! Повідомлення доставлено адмінам 🫡');
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <>
      <button className="fb-fab" title="Знайшли помилку чи є пропозиція?" onClick={() => setOpen(true)} aria-label="Зворотний звʼязок">?</button>
      {open && (
        <Modal title="Знайшли помилку чи є пропозиція?" onClose={() => setOpen(false)}>
          <p className="mu sm">Напишіть, що не працює або що покращити — це бачать адміни проєкту.</p>
          <label>Опис
            <textarea rows={5} maxLength={2000} value={body} placeholder="Напр.: кнопка «Звіт» не відкриває форму…" onChange={(e) => setBody(e.target.value)} />
          </label>
          <label>Контакт для відповіді (необовʼязково)
            <input value={contact} maxLength={120} placeholder="email / телеграм" onChange={(e) => setContact(e.target.value)} />
          </label>
          <button className="btn pri wide" style={{ marginTop: 10 }} disabled={busy || body.trim().length < 5} onClick={send}>
            {busy ? 'Надсилаємо…' : 'Надіслати'}
          </button>
        </Modal>
      )}
    </>
  );
}
