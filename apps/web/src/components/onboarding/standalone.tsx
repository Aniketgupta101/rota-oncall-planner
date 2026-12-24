'use client';

import type { ReactNode } from 'react';
import { signOut } from '@/lib/auth-client';
import { Button } from '@/components/ui';
import { ThemeToggle } from '@/components/layout/theme-toggle';

/**
 * The shell for a signed-in person who cannot use the app yet. Deliberately
 * without the navigation: every link in it would lead somewhere they have no
 * business being, and offering them reads as a broken app rather than a step
 * that is still to come.
 */
export function StandaloneScreen({ children }: { children: ReactNode }) {
  async function leave() {
    await signOut();
    window.location.assign('/sign-in');
  }

  return (
    <div className="flex min-h-[100svh] flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-3 px-4 sm:px-6">
          <span className="text-md font-semibold tracking-tight text-ink">Rota</span>
          <span className="hidden text-xs text-ink-faint sm:inline">On-call scheduling</span>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Button size="sm" variant="ghost" onClick={() => void leave()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[560px] flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
