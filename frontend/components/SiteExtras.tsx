'use client';
import dynamic from 'next/dynamic';
import { useAuth } from '@/lib/auth';

// не потрібні для першого рендеру — вантажимо окремими чанками
const ChatDock = dynamic(() => import('./chat/ChatDock'), { ssr: false });
const Feedback = dynamic(() => import('./Feedback'), { ssr: false });

export default function SiteExtras() {
  const { user, ready } = useAuth();
  return <>{ready && user && <ChatDock />}<Feedback /></>;
}
