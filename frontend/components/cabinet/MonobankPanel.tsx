'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { money, time } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Me, MonoConnection } from '@/lib/types';

type AvailableJar = { id: string; sendId: string; title: string; balance: number; goal: number | null };

export default function MonobankPanel({ me, reload }: { me: Me; reload: () => Promise<void> }) {
  const toast = useToast();
  const conn = me.monobank;
  const [token, setToken] = useState('');
  const [jars, setJars] = useState<AvailableJar[] | null>(null);
  const [hadWebhook, setHadWebhook] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [primary, setPrimary] = useState('');
  const [lite, setLite] = useState('');
  const [busy, setBusy] = useState(false);
  const [showToken, setShowToken] = useState(false); // після підключення форма хована за кнопкою
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const connected = conn?.driver === 'personal';

  async function saveTitle(id: number) {
    try {
      await api(`/me/monobank/jars/${id}`, { method: 'PATCH', json: { title: editTitle.trim() || 'Банка' } });
      setEditId(null); await reload(); toast('Назву збережено');
    } catch (e) { toast((e as Error).message); }
  }

  async function checkToken() {
    setBusy(true);
    try {
      const r = await api<{ jars: AvailableJar[]; hadWebhook: boolean }>('/me/monobank/token', { method: 'POST', json: { token } });
      setJars(r.jars); setHadWebhook(r.hadWebhook); setToken('');
      if (r.jars[0]) { setPicked([r.jars[0].id]); setPrimary(r.jars[0].id); }
      if (!r.jars.length) toast('У цьому акаунті немає банок. Створіть банку в застосунку monobank.');
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }

  async function saveJars() {
    setBusy(true);
    try {
      const r = await api<MonoConnection>('/me/monobank/jars', { method: 'POST', json: { jar_ids: picked, primary } });
      toast(r.webhookStatus === 'error' ? 'Банки збережено, але підписка на події не вдалась — ми спробуємо ще' : 'Банки підключено ✓');
      setJars(null); setShowToken(false); await reload();
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }

  async function saveLite() {
    try { await api('/me/monobank/lite', { method: 'POST', json: { url: lite } }); setLite(''); await reload(); toast('Банку додано'); }
    catch (e) { toast((e as Error).message); }
  }

  async function disconnect() {
    if (!confirm('Відключити monobank? Токен буде видалено.')) return;
    await api('/me/monobank', { method: 'DELETE' }); await reload(); toast('Відключено');
  }

  return (
    <div className="grid2">
      <div className="card pad">
        <span className="mono">Стан</span>
        {conn ? (
          <>
            <div className="srow"><span>Режим</span><b>{conn.driver === 'personal' ? 'Автопідтвердження донатів' : 'Лише посилання (lite)'}</b></div>
            {conn.driver === 'personal' && <>
              <div className="srow"><span>Події від monobank</span><span className={conn.webhookStatus === 'error' ? 'bad mono' : 'ok mono'}>{conn.webhookStatus}</span></div>
              <div className="srow"><span>Остання подія</span><span className="mono">{conn.lastEventAt ? time(conn.lastEventAt) : '—'}</span></div>
              {conn.lastError && <div className="err">{conn.lastError}</div>}
            </>}
            {(me.jars ?? []).map((j) => (
              <div className="srow" key={j.id}>
                <div className="grow">
                  {editId === j.id ? (
                    <span className="row">
                      <input value={editTitle} maxLength={40} autoFocus onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && saveTitle(j.id)} style={{ maxWidth: 220 }} />
                      <button className="btn sm" onClick={() => saveTitle(j.id)}>✓</button>
                      <button className="x" onClick={() => setEditId(null)}>✕</button>
                    </span>
                  ) : (
                    <b className="sm">{j.title}</b>
                  )}
                  {editId !== j.id && j.primary && <span className="tag ok">ОСНОВНА</span>}
                  {editId !== j.id && !j.tracked && <span className="tag" style={{ marginLeft: 6 }} title="Банка додана посиланням — платежі в ній нам не видимі">ЛИШЕ ПОСИЛАННЯ</span>}
                  <div className="mu xs">{j.url} · {money(j.balance)}</div>
                </div>
                {editId === j.id ? null : <>
                  <button className="btn sm" title="Перейменувати банку" onClick={() => { setEditId(j.id); setEditTitle(j.title); }}>✎</button>
                  {!j.primary && <button className="btn sm" onClick={async () => { await api(`/me/monobank/jars/${j.id}/primary`, { method: 'POST' }); await reload(); }}>Основна</button>}
                </>}
              </div>
            ))}
            <button className="btn danger" onClick={disconnect}>Відключити monobank</button>
          </>
        ) : <p className="mu">Банку ще не підключено — донати на вашій сторінці вимкнені.</p>}
      </div>

      <div className="card pad">
        <span className="mono">{connected ? 'Керування банками' : 'Підключити з автопідтвердженням'}</span>
        {!jars && (!connected || showToken) ? (
          <>
            {connected && <p className="mu sm" style={{ marginTop: 6 }}>Щоб додати нові або оновити баланси банок, вставте токен ще раз — monobank не дає нам переглядати список без нього (ліміт: 1 запит/хв).</p>}
            <ol className="sm col" style={{ paddingLeft: 18 }}>
              <li>Відкрийте <a href="https://api.monobank.ua/" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>api.monobank.ua</a> і відскануйте QR-код у застосунку monobank.</li>
              <li>Скопіюйте особистий токен і вставте нижче.</li>
              <li>Оберіть банки, донати в які ми маємо підтверджувати.</li>
            </ol>
            <input type="password" placeholder="Особистий токен monobank" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
            <button className="btn pri" disabled={busy || token.length < 20} onClick={checkToken}>{busy ? 'Перевіряємо…' : 'Перевірити токен'}</button>
            <div className="note">
              🔒 Токен дає доступ лише на читання виписок. Ми зберігаємо його зашифрованим і <b>обробляємо події тільки обраних банок</b> — операції по ваших картках відкидаються і не зберігаються.
              Токен можна відкликати будь-коли на api.monobank.ua.
            </div>
          </>
        ) : !jars && connected ? (
          <>
            <p className="mu sm">Банки вже підключені й автопідтвердження працює. Створили нову банку в monobank або хочете оновити баланси?</p>
            <button className="btn" onClick={() => setShowToken(true)}>+ Додати / оновити банки</button>
          </>
        ) : (
          <>
            {hadWebhook && <div className="alert"><span>У вашому токені вже налаштовано інший вебхук. Після підключення події почнуть надходити до ПОЗИВНОГО, а не до тієї інтеграції.</span></div>}
            {(jars ?? []).map((j) => (
              <label className="srow" key={j.id} style={{ flexDirection: 'row', fontWeight: 500 }}>
                <span className="row"><input type="checkbox" checked={picked.includes(j.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, j.id] : picked.filter((x) => x !== j.id))} /> {j.title} <span className="mu xs">{money(j.balance)}</span></span>
                <span className="row xs"><input type="radio" name="primary" checked={primary === j.id} onChange={() => setPrimary(j.id)} /> основна</span>
              </label>
            ))}
            <button className="btn pri" disabled={busy || !picked.length || !picked.includes(primary)} onClick={saveJars}>Підключити обрані банки</button>
          </>
        )}
        <hr style={{ border: 0, borderTop: '1px dashed var(--ln2)', margin: '8px 0' }} />
        <span className="mono">{connected ? 'Або додати банку лише посиланням' : 'Або лише посилання (без автопідтвердження)'}</span>
        <div className="inl">
          <input placeholder="https://send.monobank.ua/jar/…" value={lite} onChange={(e) => setLite(e.target.value)} />
          <button className="btn" onClick={saveLite}>Додати</button>
        </div>
        <p className="mu xs">{connected
          ? 'Така банка живе поруч з автопідтвердженням, але ми не бачимо її платежів (це посилання на чужу або окрему банку): донати в неї не зараховуються у стрічку та збори.'
          : 'У цьому режимі донати йдуть у банку, але ми не можемо їх підтвердити й зарахувати в прогрес зборів.'} Назву з посилання визначити не можна — після додавання перейменуйте банку кнопкою ✎ у списку банок.</p>
      </div>
    </div>
  );
}
