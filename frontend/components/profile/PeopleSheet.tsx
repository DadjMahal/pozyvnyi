'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ini } from '@/lib/format';
import Modal from '../Modal';
import { Img } from '../ui';

type Person = { kind: string; name: string; href: string | null; roleTitle?: string | null; avatarUrl?: string | null };

/** Списки «Стежать» (хто стежить за військовим) і «Стежу» (за ким він стежить) */
export default function PeopleSheet({ slug, mode, onClose }: { slug: string; mode: 'followers' | 'following'; onClose: () => void }) {
  const [data, setData] = useState<{ count: number; items: Person[] } | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ count: number; items: Person[] }>(`/soldiers/${slug}/${mode}`).then(setData).catch((e) => setErr((e as Error).message));
  }, [slug, mode]);

  const title = mode === 'followers' ? 'Стежать' : 'Стежу';
  return (
    <Modal title={data ? `${title} · ${data.count}` : title} onClose={onClose}>
      {err && <div className="err">{err}</div>}
      {!data && !err && <div className="spin" />}
      {data && data.items.length === 0 && <p className="mu sm">Поки порожньо</p>}
      <div className="people">
        {data?.items.map((p, i) => {
          const inner = (
            <>
              <span className="av">{p.avatarUrl ? <Img src={p.avatarUrl} alt="" /> : ini(p.name)}</span>
              <span className="grow">
                <b>{p.name}</b>
                {p.roleTitle && <span className="mu xs"> · {p.roleTitle}</span>}
              </span>
            </>
          );
          return p.href
            ? <Link key={i} className="person" href={p.href} onClick={onClose}>{inner}</Link>
            : <div key={i} className="person">{inner}</div>;
        })}
      </div>
    </Modal>
  );
}
