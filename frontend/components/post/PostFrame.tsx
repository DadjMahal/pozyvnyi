
'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ago, ini } from '@/lib/format';
import { Img } from '../ui';

export type Owner = { slug: string | null; callsign: string; avatarUrl?: string | null };

/**
 * Єдиний каркас картки публікації — однаковий у стрічці і в профілі:
 * шапка (аватар, позивний, підпис і час, меню) → вміст із відступами → дії.
 */
export default function PostFrame({ owner, at, sub, repostedBy, menu, id, children }: {
  owner: Owner; at: string | null; sub: string; repostedBy?: string; menu?: ReactNode; id?: string; children: ReactNode;
}) {
  const who = (
    <>
      <span className="av">{owner.avatarUrl ? <Img src={owner.avatarUrl} alt="" /> : ini(owner.callsign)}</span>
      <span className="pf-name">
        <b>{owner.callsign}</b>
        <span className="mono pf-sub">{sub}{at ? ` · ${ago(at)}` : ''}</span>
      </span>
    </>
  );
  return (
    <article className="card post" id={id}>
      {repostedBy && <div className="repostlbl">⟲ {repostedBy} поширив(ла)</div>}
      <div className="row phead">
        {owner.slug ? <Link className="feedwho" href={`/${owner.slug}`}>{who}</Link> : <div className="feedwho">{who}</div>}
        {menu}
      </div>
      {children}
    </article>
  );
}
