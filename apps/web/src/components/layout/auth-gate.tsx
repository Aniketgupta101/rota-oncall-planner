'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useSession } from '@/lib/auth-client';
import { AppShell } from './app-shell';
import { SkeletonRows } from '@/components/ui';

/**
 * Keeps unauthenticated users out of the app shell. The API enforces this
 * too. This is only so the browser does not flash a signed-in layout at
 * someone who is not signed in.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isPending && !session?.user) router.replace('/sign-in');
  }, [isPending, session, router]);

  if (isPending) {
    return (
      <AppShell>
        <div className="rounded-[var(--radius)] border border-line bg-surface">
          <SkeletonRows rows={4} />
        </div>
      </AppShell>
    );
  }

  if (!session?.user) return null;

  return <AppShell>{children}</AppShell>;
}
