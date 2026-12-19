'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Post } from '@/lib/types';
import Modal from '../Modal';
import { ClockIcon, DotsIcon, PencilIcon, TrashIcon } from './Icons';

type Rev = { body: string; createdAt: string | null };

/** Меню «⋯» для своєї публікації: редагування, історія змін, видалення (підтвердження — у батька). */
export default function PostMenu({ post, onUpdated, onDelete }: { post: Post; onUpdated?: (p: Post) => void; onDelete?: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState<null | 'edit' | 'history'>(null);
  const [text, setText] = useState(post.body);
  const [busy, setBusy] = useState(false);
  const [revs, setRevs] = useState<{ current: string; revisions: Rev[] } | null>(null);

  useEffect(() => { if (sheet === 'edit') setText(post.body); }, [sheet, post.body]);

  useEffect(() => {
    if (sheet !== 'history') return;
    setRevs(null);
    api<{ current: string; revisions: Rev[] }>(`/posts/${post.id}/history`)
      .then((r) => setRevs({ current: r.current, revisions: r.revisions }))
      .catch((e) => toast((e as Error).message));
  }, [sheet, post.id, toast]);

  async function save() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const np = await api<Post>(`/posts/${post.id}`, { method: 'PATCH', json: { body } });
      onUpdated?.(np);
      setSheet(null);
      toast('Публікацію оновлено');
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="pmenu-wrap">
      <button className="pmenu-btn" aria-label="Дії з публікацією" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
        <DotsIcon size={22} />
      </button>
      {open && (
        <div className="pmenu" role="menu" onMouseLeave={() => setOpen(false)}>
          <button role="menuitem" onClick={() => { setOpen(false); setSheet('edit'); }}><PencilIcon size={18} /> Редагувати</button>
          <button role="menuitem" onClick={() => { setOpen(false); setSheet('history'); }}><ClockIcon size={18} /> Історія змін</button>
          {onDelete && (
            <button role="menuitem" className="danger" onClick={() => { setOpen(false); onDelete(); }}><TrashIcon size={18} /> Видалити</button>
          )}
        </div>
      )}

      {sheet === 'edit' && (
        <Modal title="Редагувати публікацію" onClose={() => setSheet(null)}>
          <textarea className="edit-area" rows={5} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} aria-label="Текст публікації" />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12, gap: 8 }}>
            <button className="btn" onClick={() => setSheet(null)}>Скасувати</button>
            <button className={`btn pri ${busy ? 'busy' : ''}`} disabled={!text.trim() || busy} onClick={save}>Зберегти</button>
          </div>
          <p className="mu xs" style={{ marginTop: 8 }}>Попередня версія зберігається в історії змін.</p>
        </Modal>
      )}

      {sheet === 'history' && (
        <Modal title="Історія змін" onClose={() => setSheet(null)}>
          {!revs ? <div className="spin" /> : (
            <div className="revs">
              <div className="rev cur"><span className="mono">Поточна версія</span><p>{revs.current}</p></div>
              {revs.revisions.length === 0 && <p className="mu sm">Змін ще не було.</p>}
              {revs.revisions.map((r, i) => (
                <div className="rev" key={i}><span className="mono">{r.createdAt ? ago(r.createdAt) : ''}</span><p>{r.body}</p></div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
