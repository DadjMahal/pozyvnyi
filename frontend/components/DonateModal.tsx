'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money, pct } from '@/lib/format';
import type { FunItem, Goal, Intent, Soldier } from '@/lib/types';
import Modal from './Modal';

export type DonateTarget = { type: 'fun'; item: FunItem } | { type: 'goal'; goal: Goal } | { type: 'free' };
export type ContentRef = { type: 'post' | 'social'; id: number };
type Step = 'form' | 'handoff' | 'waiting' | 'done' | 'timeout';

const WAIT_MS = 15 * 60 * 1000;

/**
 * Донат без прийому платежів:
 * 1) створюємо намір (код PZ-XXXXX + сума з кодовими копійками)
 * 2) відкриваємо банку monobank з підставленою сумою і коментарем
 * 3) опитуємо статус, поки вебхук monobank не підтвердить надходження
 */
export default function DonateModal({ soldier, target, content, onClose, onDone }: {
  soldier: Soldier; target: DonateTarget; content?: ContentRef; onClose: () => void; onDone?: () => void;
}) {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>('form');
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState(500);
  const [msg, setMsg] = useState('');
  const [name, setName] = useState('');
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [intent, setIntent] = useState<Intent | null>(null);

  const total = target.type === 'fun' ? target.item.price * qty : Math.round(amount * 100);
  // 'free' теж іде як amount

  async function create() {
    setBusy(true); setErr('');
    try {
      const it = await api<Intent>('/intents', {
        method: 'POST',
        json: {
          soldier: soldier.slug,
          target_type: target.type,
          target_id: target.type === 'fun' ? target.item.id : target.type === 'goal' ? target.goal.id : undefined,
          quantity: qty,
          amount: target.type === 'goal' ? amount : undefined,
          message: msg || undefined,
          donor_name: !user && name ? name : undefined,
          anonymous: anon,
          content_type: content?.type,
          content_id: content?.id,
        },
      });
      setIntent(it);
      setStep('handoff');
      copy(it.comment);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {});
  }

  function opened() {
    if (!intent) return;
    api(`/intents/${intent.code}/opened`, { method: 'POST' }).catch(() => {});
    setStep('waiting');
  }

  useEffect(() => {
    if (step !== 'waiting' || !intent) return;
    const started = Date.now();
    const t = setInterval(async () => {
      try {
        const r = await api<Intent>(`/intents/${intent.code}`);
        if (r.status === 'matched') { setIntent(r); setStep('done'); onDone?.(); clearInterval(t); }
        else if (Date.now() - started > WAIT_MS) { setStep('timeout'); clearInterval(t); }
      } catch { /* мережа — пробуємо далі */ }
    }, 4000);
    return () => clearInterval(t);
  }, [step, intent, onDone]);

  if (!soldier.donate.enabled) {
    return <Modal title={`Донат · ${soldier.callsign}`} onClose={onClose}><p className="mu">Військовий ще не підключив банку monobank.</p></Modal>;
  }

  return (
    <Modal title={`Донат · ${soldier.callsign}${content ? ' · за контент' : ''}`} onClose={onClose}>
      {step === 'form' && (
        <>
          {target.type === 'fun' ? (
            <>
              <div className="dfun"><span className="em" style={{ fontSize: 48 }}>{target.item.emoji}</span><div><b style={{ fontSize: 18 }}>{target.item.title}</b><div className="mu">{money(target.item.price)} за штуку</div></div></div>
              <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))}>−</button><b>×{qty}</b><button onClick={() => setQty(Math.min(99, qty + 1))}>+</button></div>
              <div className="chips" style={{ justifyContent: 'center' }}>{[1, 3, 5, 10].map((n) => <button key={n} className={`chip ${qty === n ? 'on' : ''}`} onClick={() => setQty(n)}>×{n}{n === 10 ? ' на всю зміну' : ''}</button>)}</div>
            </>
          ) : target.type === 'goal' ? (
            <>
              <div><b style={{ fontSize: 18 }}>{target.goal.title}</b><div className="bar"><i style={{ width: `${pct(target.goal)}%` }} /></div><span className="mono">{money(target.goal.raised)} з {money(target.goal.target)}</span></div>
              <div className="chips">{[100, 500, 1000, 5000].map((v) => <button key={v} className={`chip ${amount === v ? 'on' : ''}`} onClick={() => setAmount(v)}>₴{v.toLocaleString('uk-UA')}</button>)}</div>
              <input type="number" min={10} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
            </>
          ) : (
            <>
              <div><b style={{ fontSize: 18 }}>💛 На вільні потреби</b><div className="mu">найпер urgentніша потреба підрозділу</div></div>
              <div className="chips">{[100, 500, 1000, 5000].map((v) => <button key={v} className={`chip ${amount === v ? 'on' : ''}`} onClick={() => setAmount(v)}>₴{v.toLocaleString('uk-UA')}</button>)}</div>
              <input type="number" min={10} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
            </>
          )}
          {!user && !anon && <input placeholder="Ваше ім'я для стіни подяк (необов'язково)" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />}
          <textarea rows={2} maxLength={280} placeholder="Повідомлення військовому (необов'язково)" value={msg} onChange={(e) => setMsg(e.target.value)} />
          <label className="tog"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Задонатити анонімно</label>
          {err && <div className="err">{err}</div>}
          <button className="btn pri wide" disabled={busy || total < 1000} onClick={create}>{busy ? 'Готуємо…' : `Перейти до monobank · ${money(total)}`}</button>
          <p className="mono c">Оплата відбувається на сторінці monobank. Ми не отримуємо і не зберігаємо ваші гроші чи картку.</p>
        </>
      )}

      {step === 'handoff' && intent && (
        <>
          <div className="codebox"><span className="mono">Ваш код донату</span><b>{intent.code}</b><span className="mono">сума до сплати: {money(intent.suggestedAmount, true)}</span></div>
          <div className="note">
            У monobank відкриється банка військового з уже підставленими сумою і коментарем.
            {intent.suggestedAmount !== intent.expectedAmount && <> Кілька «зайвих» копійок — це мітка, за якою ми знайдемо ваш платіж.</>}
            {' '}Якщо коментар не підставився — вставте код <b>{intent.code}</b> у поле «Коментар».
          </div>
          <button className="btn wide" onClick={() => copy(intent.comment)}>{copied ? '✓ Коментар скопійовано' : '⧉ Скопіювати коментар'}</button>
          <a className="btn pri wide" href={intent.jarUrl} target="_blank" rel="noopener noreferrer" onClick={opened}>Відкрити банку monobank ↗</a>
        </>
      )}

      {step === 'waiting' && intent && (
        <div className="thx">
          <div className="spin" />
          <b>Чекаємо підтвердження від monobank…</b>
          <p className="mu sm">Зазвичай це до хвилини після оплати. Можна закрити вікно — донат зарахується автоматично.</p>
          <span className="mono">{intent.code} · {money(intent.suggestedAmount, true)}</span>
          <a className="btn sm" href={intent.jarUrl} target="_blank" rel="noopener noreferrer">Відкрити банку ще раз</a>
        </div>
      )}

      {step === 'done' && intent && (
        <div className="thx">
          <div className="salute">🫡</div><h2>ДЯКУЄМО</h2>
          <p style={{ font: '800 18px var(--mono)' }}>{money(intent.amount ?? intent.suggestedAmount, true)}</p>
          <p>{intent.label}</p>
          <p className="mu sm">{soldier.callsign} побачить ваш донат. Коли збір закриють — тут з&apos;явиться звіт із чеками.</p>
          <button className="btn pri wide" onClick={onClose}>Готово</button>
        </div>
      )}

      {step === 'timeout' && intent && (
        <div className="thx">
          <b>Поки не бачимо платежу</b>
          <p className="mu sm">Якщо ви оплатили — донат зарахується, щойно monobank передасть дані. Код вашого донату: <b>{intent.code}</b></p>
          <button className="btn wide" onClick={onClose}>Закрити</button>
        </div>
      )}
    </Modal>
  );
}
