import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="narrow c">
      <div className="card empty">
        <div style={{ fontSize: 42 }}>🧭</div>
        <h2>Сторінку не знайдено</h2>
        <p className="mu sm">Можливо, позивний змінився або сторінку приховано.</p>
        <Link className="btn pri" href="/">На головну</Link>
      </div>
    </div>
  );
}
