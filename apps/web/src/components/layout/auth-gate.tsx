'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/lib/auth-client';
import { useTRPC } from '@/lib/trpc';
import { AppShell } from './app-shell';
import { SkeletonRows } from '@/components/ui';
import { StartTeam } from '@/components/onboarding/start-team';
import { NotOnTeam } from '@/components/onboarding/not-on-team';

/**
 * Decides which of the three shells a signed-in person gets.
 *
 * Being signed in is not the same as being on a rota. An account is linked to
 * a team member by email address, and until that happens the app has nothing
 * to show: every page would be someone else's rota with no row for the reader.
 * Rather than let each page discover that for itself, the decision is made
 * once, here.
 *
 * The API enforces all of this too. This only keeps the browser from showing a
 * layout the server would refuse to fill.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const trpc = useTRPC();
  const { data: session, isPending } = useSession();
  const router = useRouter();

  const signedIn = Boolean(session?.user);
  const me = useQuery({ ...trpc.me.queryOptions(), enabled: signedIn });
  const teamEmpty = useQuery({
    ...trpc.members.teamEmpty.queryOptions(),
    // Only asked when it can change the answer: a linked member is already in.
    enabled: signedIn && me.data !== undefined && me.data?.memberId == null,
  });

  useEffect(() => {
    if (!isPending && !signedIn) router.replace('/sign-in');
  }, [isPending, signedIn, router]);

  if (isPending || (signedIn && me.isPending)) return <Loading />;
  if (!session?.user) return null;

  const user = me.data;
  if (!user) return <Loading />;

  if (user.memberId === null) {
    if (teamEmpty.isPending) return <Loading />;
    return teamEmpty.data ? <StartTeam name={user.name} /> : <NotOnTeam email={user.email} />;
  }

  return <AppShell>{children}</AppShell>;
}

function Loading() {
  return (
    <AppShell>
      <div className="rounded-[var(--radius-lg)] border border-line bg-surface">
        <SkeletonRows rows={4} />
      </div>
    </AppShell>
  );
}
