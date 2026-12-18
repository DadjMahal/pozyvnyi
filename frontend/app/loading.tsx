import { CardsSkeleton, Sk } from '@/components/Skeleton';

export default function Loading() {
  return <div className="wrap"><Sk h={300} /><div style={{ height: 24 }} /><CardsSkeleton /></div>;
}
