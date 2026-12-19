'use client';
import { useEffect, useState } from 'react';

type Req = { msg: string; ok: string; cancel: string; resolve: (v: boolean) => void };
let push: ((r: Req) => void) | null = null;

/** Стилізоване підтвердження замість window.confirm. Повертає Promise<boolean>. */
export function confirmDialog(msg: string, ok = 'Так', cancel = 'Скасувати'): Promise<boolean> {
  return new Promise((resolve) => {
    if (push) push({ msg, ok, cancel, resolve });
    else resolve(typeof window !== 'undefined' && window.confirm(msg));
  });
}

/** Монтується один раз у Providers */
export function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => {
    push = (r) => setReq(r);
    return () => { push = null; };
  }, []);
  if (!req) return null;
  const done = (v: boolean) => { req.resolve(v); setReq(null); };
  return (
    <div className="cfm-back" role="presentation" onClick={() => done(false)}>
      <div className="cfm card" role="alertdialog" aria-modal="true" aria-label={req.msg} onClick={(e) => e.stopPropagation()}>
        <p className="cfm-msg">{req.msg}</p>
        <div className="cfm-btns">
          <button className="btn" onClick={() => done(false)}>{req.cancel}</button>
          <button className="btn pri" autoFocus onClick={() => done(true)}>{req.ok}</button>
        </div>
      </div>
    </div>
  );
}
