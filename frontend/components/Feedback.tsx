'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import Modal from './Modal';
import { BusyButton } from './ui';

/** «Знайшли помилку чи є пропозиція?» — плаваюча кнопка + форма (йде в скарги адмінки). */
export default function Feedback() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [contact, setContact] = useState('');

  return (
    <>
      <button className="fb-fab" title="Знайшли помилку чи є пропозиція?" aria-label="Зворотний звʼязок" onClick={() => setOpen(true)}>?</button>
      {open && (
        <Modal title="Знайшли помилку чи є пропозиція?" onClose={() => setOpen(false)}>
          <p className="mu sm">Напишіть, що не працює або що покращити — це бачать адміни проєкту.</p>
          <label>Опис
            <textarea rows={5} maxLength={2000} value={body} placeholder="Напр.: кнопка «Звіт» не відкриває форму…" onChange={(e) => setBody(e.target.value)} />
          </label>
          <label>Контакт для відповіді (необовʼязково)
            <input value={contact} maxLength={120} placeholder="email / телеграм" onChange={(e) => setContact(e.target.value)} />
          </label>
          <BusyButton className="btn pri wide" busyText="Надсилаємо…" disabled={body.trim().length < 5} onClick={async () => {
            await api('/feedback', { method: 'POST', json: { body, contact: contact || undefined } });
            setOpen(false); setBody(''); setContact('');
            toast('Дякуємо! Повідомлення доставлено адмінам 🫡', 'ok');
          }}>Надіслати</BusyButton>
        </Modal>
      )}
    </>
  );
}
