'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="narrow"><div className="card empty">
      <h2>Не вдалося завантажити сторінку</h2>
      <p className="mu sm">Схоже, сервер тимчасово недоступний або зник звʼязок.</p>
      <button className="btn pri" onClick={reset}>Спробувати ще раз</button>
    </div></div>
  );
}
