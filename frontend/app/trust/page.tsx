import { TP } from '@/lib/theme';

export default function TrustPage() {
  return (
    <div className="wrap" style={{ maxWidth: 780 }}>
      <span className="mono">[ Довіра ]</span>
      <h1 style={{ margin: '10px 0 14px' }}>Довіра — це не лайки.<br />Це <span style={{ color: 'var(--ac)' }}>звіти</span>.</h1>
      <p className="mu" style={{ fontSize: 17, maxWidth: 560 }}>Кожен військовий має рейтинг 0–100. Він складається з п&apos;яти частин і перераховується автоматично.</p>
      <div className="card pad" style={{ marginTop: 24 }}>
        {TP.map(([key, n, max, h], i) => (
          <div className="srow" key={key}><span className="mono" style={{ width: 36 }}>0{i + 1}</span><div className="grow"><b>{n}</b><div className="mu sm">{h}</div></div><b className="mono" style={{ fontSize: 18, color: 'var(--tx)' }}>{max}</b></div>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 14 }}>
        <div className="card pad" style={{ marginTop: 14 }}><span className="mono">З чого складається довіра (0–100)</span><ul style={{ margin: '10px 0 0 18px', lineHeight: 1.7 }}><li>Верифікація — до 25: селфі у формі й перевірка модератором</li><li>Звітність — до 35: збори, закриті звітом із чеками</li><li>Швидкість звітів — до 10: звіт протягом 14 днів після закриття</li><li>Спільнота — до 20: підтвердження донатерів, без підтверджених скарг</li><li>Соцмережі — до 10: підключені акаунти й аудиторія</li><li>Бонус поручителя — +5…+10: верифікований військовий, якого ви запросили кодом. Разом не більше 100, тож досягти 100 можна і без поручителя</li></ul></div>
      <div className="card pad"><span className="mono">Як ми відстежуємо донати</span>
          <ol className="sm col" style={{ paddingLeft: 18 }}>
            <li>Ви тапаєте «задонатити» — ми створюємо код PZ-XXXXX.</li>
            <li>Відкривається банка monobank військового з сумою і кодом у коментарі.</li>
            <li>Ви платите на сторінці monobank — гроші одразу в банці військового.</li>
            <li>monobank повідомляє нас про надходження, і ми зараховуємо донат у збір.</li>
          </ol>
        </div>
        <div className="card pad"><span className="mono" style={{ color: 'var(--bad)' }}>Червоні прапорці</span>
          <ul className="sm col" style={{ paddingLeft: 18 }}>
            <li>Збір закрито без звіту понад 14 днів</li>
            <li>Витрачено помітно менше, ніж зібрано, без пояснень</li>
            <li>Скарги донатерів, підтверджені модерацією</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
