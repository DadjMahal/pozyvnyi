import Link from 'next/link';
export default function NotFound() {
  return <div className="narrow"><div className="card empty"><h2>Сторінку не знайдено</h2><Link className="btn" href="/">На головну</Link></div></div>;
}
