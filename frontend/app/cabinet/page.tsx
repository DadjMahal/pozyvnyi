'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ini } from '@/lib/format';
import { accentOf, onOf } from '@/lib/theme';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import { VBadge } from '@/components/Trust';
import Overview from '@/components/cabinet/Overview';
import ProfileChecklist from '@/components/cabinet/ProfileChecklist';
import DesignStudio from '@/components/cabinet/DesignStudio';
import ContentEditor from '@/components/cabinet/ContentEditor';
import MonobankPanel from '@/components/cabinet/MonobankPanel';
import SocialPanel from '@/components/cabinet/SocialPanel';
import DonationsTable from '@/components/cabinet/DonationsTable';
import DonorHome from '@/components/cabinet/DonorHome';
import StreamTab from '@/components/cabinet/StreamTab';
import StreamKitCard from '@/components/cabinet/StreamKitCard';

// Пости, звіти і чати живуть на сторінці профілю; кабінет — налаштування, інтеграції, донати
const TABS: [string, string][] = [['ov', 'Огляд'], ['design', '🎨 Дизайн'], ['content', 'Про мене та збіри'], ['mono', 'monobank'], ['soc', 'Соцмережі'], ['donations', 'Донати'], ['stream', '⚙ Налаштування']];

function Cabinet() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  // вкладка — локальний стейт: перемикання без перезавантаження сторінки (URL синхронізуємо shallow)
  const [tab, setTab] = useState(params.get('tab') || 'ov');
  const [me, setMe] = useState<Me | null>(null);

  const reload = useCallback(async () => { setMe(await api<Me>('/me/soldier')); }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user) { router.replace('/join'); return; }
    if (user.role !== 'soldier') return; // донатер — свій кабінет нижче
    reload().catch(() => toast('Не вдалося завантажити кабінет'));
  }, [ready, user, router, reload, toast]);

  useEffect(() => {
    const c = params.get('connected'), e = params.get('error');
    if (c) { toast('Соцмережу підключено ✓'); void reload(); }
    if (e) toast('Не вдалося підключити соцмережу');
  }, [params, toast, reload]);

  if (user && user.role !== 'soldier') return <DonorHome />;
  if (!me) return <div className="wrap"><div className="spin" /></div>;

  const go = (t: string) => {
    setTab(t);
    window.history.replaceState(null, '', `/cabinet?tab=${t}`);
  };
  // пости, звіти і чати тепер на сторінці профілю
  const panels: Record<string, ReactNode> = {
    ov: <><ProfileChecklist me={me} go={go} /><Overview me={me} go={go} /></>,
    design: <DesignStudio me={me} onSaved={(design) => setMe({ ...me, design })} onMedia={reload} />,
    content: <ContentEditor me={me} reload={reload} />,
    mono: <MonobankPanel me={me} reload={reload} />,
    soc: <SocialPanel reload={reload} />,
    donations: <DonationsTable />,
    stream: <><StreamKitCard slug={me.slug} /><StreamTab me={me} reload={reload} /></>,
  };

  return (
    <div className="wrap">
      <div className="cabhead">
        <div className="av" style={{ background: accentOf(me.design), color: onOf(me.design) }}>{me.avatarUrl ? <img src={me.avatarUrl} alt={me.callsign} /> : ini(me.callsign)}</div>
        <div className="grow"><span className="mono">Кабінет</span><h2>{me.callsign} <VBadge status={me.status} /></h2></div>
        <Link className="btn" href={`/${me.slug}`}>Моя сторінка ↗</Link>
      </div>
      {me.status === 'draft' && <div className="alert"><span>Верифікація — за бажанням: підтверджений профіль отримує знак ✓ і вищу довіру донатерів.</span><Link className="btn sm" href="/verify">Пройти верифікацію</Link></div>}
      {me.status === 'rejected' && <div className="alert"><span>Верифікацію відхилено: {me.verification?.reviewNote}</span><Link className="btn sm" href="/verify">Подати знову</Link></div>}
      {!me.donate.enabled && <div className="alert"><span>Підключіть банку monobank, щоб приймати донати.</span><button className="btn sm" onClick={() => go('mono')}>Підключити</button></div>}
      <div className="tabs">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{n}</button>)}</div>
      {panels[tab] ?? panels.ov}
    </div>
  );
}

export default function CabinetPage() {
  return <Suspense fallback={<div className="wrap"><div className="spin" /></div>}><Cabinet /></Suspense>;
}
