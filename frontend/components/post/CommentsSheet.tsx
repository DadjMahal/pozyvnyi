'use client';
import { confirmDialog } from '../ConfirmDialog';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, ini, opsecCheck } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Comment } from '@/lib/types';
import Modal from '../Modal';
import { Img } from '../ui';

/** Коментарі під публікацією: список (нові внизу), відповідь, видалення своїх. Опсек-фільтр діє і тут. */
export default function CommentsSheet({ postId, kind = 'post', onCount, onClose }: { postId: number; kind?: 'post' | 'social'; onCount: (n: number) => void; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState<Comment[] | null>(null);
  const [more, setMore] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const bad = opsecCheck(text);
  const root = kind === 'social' ? `/social-items/${postId}` : `/posts/${postId}`;
  const delRoot = kind === 'social' ? '/social-comments' : '/comments';

  useEffect(() => {
    api<{ comments: Comment[]; hasMore: boolean; count: number }>(`${root}/comments`)
      .then((r) => { setList(r.comments); setMore(r.hasMore); onCount(r.count); })
      .catch((e) => { setList([]); toast((e as Error).message); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root]);

  async function loadMore() {
    if (!list?.length) return;
    const r = await api<{ comments: Comment[]; hasMore: boolean }>(`${root}/comments?before=${list[0].id}`);
    setList((x) => [...r.comments, ...(x ?? [])]);
    setMore(r.hasMore);
  }

  async function send() {
    const body = text.trim();
    if (!body || bad || busy) return;
    setBusy(true);
    try {
      const c = await api<Comment & { count: number }>(`${root}/comments`, { method: 'POST', json: { body } });
      setList((x) => [...(x ?? []), c]);
      onCount(c.count);
      setText('');
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (!(await confirmDialog('Видалити коментар?', 'Видалити'))) return;
    try {
      const r = await api<{ count: number }>(`${delRoot}/${id}`, { method: 'DELETE' });
      setList((x) => (x ?? []).filter((c) => c.id !== id));
      onCount(r.count);
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <Modal title="Коментарі" onClose={onClose}>
      <div className="cmtlist">
        {more && <button className="btn sm wide" onClick={loadMore}>Раніші коментарі</button>}
        {list === null && <div className="spin" />}
        {list?.length === 0 && <p className="mu sm c">Поки без коментарів. Будьте першим.</p>}
        {list?.map((c) => (
          <div className="cmt" key={c.id}>
            <span className="av">{c.author.avatarUrl ? <Img src={c.author.avatarUrl} alt="" /> : ini(c.author.name)}</span>
            <div className="cbody">
              <div className="cmeta">
                {c.author.slug ? <Link href={`/${c.author.slug}`} onClick={onClose}><b>{c.author.name}</b></Link> : <b>{c.author.name}</b>}
                <span>{ago(c.createdAt)}</span>
                {c.mine && <button className="cdel" onClick={() => remove(c.id)} aria-label="Видалити коментар">Видалити</button>}
              </div>
              <p>{c.body}</p>
            </div>
          </div>
        ))}
      </div>

      {user ? (
        <>
          {bad && <div className="chint bad">🛡 Схоже на {bad}. Такий коментар не надсилаємо.</div>}
          <div className="cmtform">
            <textarea rows={1} maxLength={500} value={text} placeholder="Написати коментар…" aria-label="Коментар"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button className={`btn pri ${busy ? 'busy' : ''}`} disabled={!text.trim() || !!bad || busy} onClick={send}>➤</button>
          </div>
        </>
      ) : (
        <p className="mu sm"><Link href="/join" onClick={onClose}>Увійдіть</Link>, щоб коментувати.</p>
      )}
    </Modal>
  );
}
