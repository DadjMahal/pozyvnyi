'use client';
import { confirmDialog } from '../ConfirmDialog';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ini, money, time } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { SoldierCard, User } from '@/lib/types';
import { Img } from '../ui';
import CropModal from './CropModal';

type Donation = { amount: number; label: string; name: string; callsign?: string; slug?: string; at?: string | null };
type DonorData = { stats: { total: number; count: number; soldiers: number }; items: Donation[] };
type Profile = User & { followingCount: number };
type Tab = 'donations' | 'following' | 'profile';

/**
 * Кабінет донатера: історія допомоги, за ким стежу, і профіль (публічність, нік, опис, аватар).
 * Донатера не стежать — його увага йде на контент військових.
 */
export default function DonorHome() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('donations');
  const [d, setD] = useState<DonorData | null>(null);
  const [follow, setFollow] = useState<SoldierCard[] | null>(null);
  const [prof, setProf] = useState<Profile | null>(null);
  const [unfollowing, setUnfollowing] = useState<string | null>(null);

  const loadDonor = useCallback(() => { api<DonorData>('/me/donor').then(setD).catch((e) => toast((e as Error).message)); }, [toast]);
  const loadFollow = useCallback(() => { api<SoldierCard[]>('/me/following').then(setFollow).catch(() => setFollow([])); }, []);
  const loadProf = useCallback(() => { api<Profile>('/me/profile').then(setProf).catch(() => {}); }, []);
  useEffect(() => { loadDonor(); loadFollow(); loadProf(); }, [loadDonor, loadFollow, loadProf]);

  const unfollow = async (slug: string) => {
    setUnfollowing(slug);
    try {
      await api(`/soldiers/${slug}/follow`, { method: 'DELETE' });
      setFollow((x) => (x ? x.filter((s) => s.slug !== slug) : x));
      toast('Відписано');
    } catch (e) { toast((e as Error).message); }
    finally { setUnfollowing(null); }
  };

  return (
    <div className="wrap">
      <div className="cabhead">
        <div className="av">{user?.avatarUrl ? <Img src={user.avatarUrl} alt="" /> : ini(user?.name ?? 'Д')}</div>
        <div className="grow"><span className="mono">Кабінет донатера</span><h2>{user?.name}</h2></div>
        <Link className="btn sm" href="/feed">📰 Стрічка</Link>
        {prof?.isPublic && prof.slug && <Link className="btn sm" href={`/d/${prof.slug}`}>Моя сторінка ↗</Link>}
      </div>

      <div className="tabs">
        {([['donations', 'Мої донати'], ['following', `Стежу · ${follow?.length ?? 0}`], ['profile', 'Профіль']] as [Tab, string][]).map(([k, n]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>
        ))}
      </div>

      {tab === 'donations' && (
        <>
          <div className="kpis">
            <div><b style={{ fontSize: 22 }}>{d ? money(d.stats.total) : '—'}</b><span className="mono">усього допоміг</span></div>
            <div><b style={{ fontSize: 22 }}>{d?.stats.count ?? '—'}</b><span className="mono">донатів</span></div>
            <div><b style={{ fontSize: 22 }}>{d?.stats.soldiers ?? '—'}</b><span className="mono">військових підтримав</span></div>
          </div>
          {!d ? <div className="spin" /> : d.items.length === 0 ? (
            <div className="card empty mu">Ще немає донатів. <Link href="/">Обери військового</Link> — кожна гривня зі звітом.</div>
          ) : (
            <div className="card pad" style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead><tr><th>Коли</th><th>На що</th><th>Кому</th><th>Сума</th></tr></thead>
                <tbody>
                  {d.items.map((x, i) => (
                    <tr key={i}>
                      <td className="mu xs">{time(x.at)}</td>
                      <td>{x.label}</td>
                      <td>{x.slug ? <Link href={`/${x.slug}`}>{x.callsign}</Link> : x.callsign}</td>
                      <td><b>{money(x.amount)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'following' && (
        <div className="card pad">
          {!follow ? <div className="spin" /> : follow.length === 0 ? (
            <div className="empty"><b>Ви ще ні за ким не стежите</b><span className="mu sm">Знайдіть військового і натисніть «＋ Стежити» — його пости зʼявляться у вашій стрічці.</span><Link className="btn pri" href="/">Знайти військових</Link></div>
          ) : follow.map((s) => (
            <div className="fitem" key={s.slug}>
              <span className="av">{s.avatarUrl ? <Img src={s.avatarUrl} alt="" /> : ini(s.callsign)}</span>
              <div className="grow"><Link href={`/${s.slug}`}><b>{s.callsign}</b></Link><div className="mu xs">{[s.roleTitle, s.front].filter(Boolean).join(' · ') || '—'}</div></div>
              <button className={`btn sm ${unfollowing === s.slug ? 'busy' : ''}`} disabled={unfollowing === s.slug} onClick={() => unfollow(s.slug)}>Відписатись</button>
            </div>
          ))}
        </div>
      )}

      {tab === 'profile' && prof && <ProfileForm prof={prof} onSaved={() => { loadProf(); refresh(); }} />}
    </div>
  );
}

function ProfileForm({ prof, onSaved }: { prof: Profile; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(prof.name);
  const [bio, setBio] = useState(prof.bio ?? '');
  const [isPublic, setIsPublic] = useState(prof.isPublic ?? false);
  const [slug, setSlug] = useState(prof.slug ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [avatar, setAvatar] = useState(prof.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const dirty = name !== prof.name || bio !== (prof.bio ?? '') || isPublic !== (prof.isPublic ?? false) || (slug || '') !== (prof.slug ?? '');

  async function save() {
    setSaving(true);
    try {
      await api('/me/profile', { method: 'PATCH', json: { name, bio, is_public: isPublic, slug: slug || null } });
      toast('Профіль збережено');
      onSaved();
    } catch (e) { toast((e as Error).message); }
    finally { setSaving(false); }
  }

  async function uploadAvatar(blob: Blob) {
    const fd = new FormData();
    fd.append('file', blob, 'avatar.jpg');
    const r = await api<{ avatarUrl: string }>('/me/avatar', { method: 'POST', form: fd });
    setAvatar(r.avatarUrl); setFile(null);
    toast('Аватар оновлено');
    onSaved();
  }

  async function removeAvatar() {
    if (!(await confirmDialog('Прибрати аватар?', 'Прибрати'))) return;
    await api('/me/avatar', { method: 'DELETE' });
    setAvatar(null); toast('Аватар прибрано'); onSaved();
  }

  return (
    <div className="grid2">
      <div className="card pad col">
        <span className="mono">Аватар</span>
        <div className="mediarow">
          <button type="button" className="mthumb rnd" aria-label="Змінити аватар" style={avatar ? { backgroundImage: `url(${avatar})` } : undefined} onClick={() => pick.current?.click()}>{!avatar && '＋'}</button>
          <div className="grow"><b className="sm">Фото профілю</b><div className="mu xs">коло · кадр 1:1</div></div>
          <button className="btn sm" onClick={() => pick.current?.click()}>{avatar ? 'Замінити' : 'Завантажити'}</button>
          {avatar && <button className="x" aria-label="Прибрати аватар" onClick={removeAvatar}>✕</button>}
        </div>
        <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setFile(f); }} />
        {file && <CropModal file={file} aspect={1} round outW={512} outH={512} title="Кадрування · Аватар" onCancel={() => setFile(null)} onSave={uploadAvatar} />}
      </div>

      <div className="card pad col">
        <span className="mono">Профіль</span>
        <label>Імʼя<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <label>Коротко про себе
          <textarea rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <div className="counter">{bio.length}/280</div>
        <div className="pubrow">
          <div><b className="sm">Публічний профіль</b><div className="mu xs">{isPublic ? 'Сторінку бачать усі за посиланням' : 'Ви бачите лише свій кабінет'}</div></div>
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} aria-label="Публічний профіль" style={{ width: 22, height: 22, accentColor: 'var(--ac)' }} />
        </div>
        {isPublic && (
          <label>Нік у посиланні
            <input value={slug} maxLength={30} placeholder="наприклад: olena" onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))} />
            <span className="mu xs">{typeof window !== 'undefined' ? window.location.host : ''}/d/{slug || '…'}</span>
          </label>
        )}
        <button className={`btn pri ${saving ? 'busy' : ''}`} disabled={!dirty || !name.trim() || saving} onClick={save}>Зберегти</button>
      </div>
    </div>
  );
}
