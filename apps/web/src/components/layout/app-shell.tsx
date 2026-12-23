'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import { viewerTimeZone } from '@/lib/format';
import { Button } from '@/components/ui';
import { PrimaryNav } from './primary-nav';
import { ThemeToggle } from './theme-toggle';

export function AppShell({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const [zone, setZone] = useState<string | null>(null);
  useEffect(() => setZone(viewerTimeZone()), []);

  async function leave() {
    await signOut();
    window.location.assign('/sign-in');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-baseline gap-2">
            <span className="text-md font-semibold tracking-tight text-ink">Rota</span>
            <span className="hidden text-xs text-ink-faint sm:inline">On-call scheduling</span>
          </Link>

          <div className="hidden md:block">
            <PrimaryNav layout="bar" />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {zone ? (
              <span className="tabular hidden text-xs text-ink-faint lg:inline">{zone}</span>
            ) : null}
            <ThemeToggle />
            {session?.user ? (
              <>
                <span className="hidden max-w-[180px] truncate text-sm text-ink-muted xl:inline">
                  {session.user.email}
                </span>
                <Button size="sm" variant="ghost" onClick={() => void leave()}>
                  Sign out
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div className="md:hidden">
          <PrimaryNav layout="strip" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-5 sm:px-6 sm:py-7">
        {children}
      </main>
    </div>
  );
}
