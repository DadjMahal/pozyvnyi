'use client';
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/lib/toast';
import type { ReactNode } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  return <AuthProvider><ToastProvider>{children}</ToastProvider></AuthProvider>;
}
