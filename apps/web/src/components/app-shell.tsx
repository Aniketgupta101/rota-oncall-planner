'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import { viewerTimeZone } from '@/lib/format';
import { Button, cx } from './ui';

const nav = [
  { href: '/', label: 'Dashboard' },
  { href: '/rota', label: 'Rota' },
  { href: '/team', label: 'Team' },
  { href: '/holidays', label: 'Holidays' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center gap-6 px-6">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-ink">Rota</span>
            <span className="text-[12px] text-ink-faint">On-call scheduling</span>
          </Link>

          <nav className="flex items-center gap-0.5" aria-label="Main">
            {nav.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'rounded-[6px] px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                    active ? 'bg-sunken text-ink' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-[12px] text-ink-faint sm:inline">
              {viewerTimeZone()}
            </span>
            {session?.user ? (
              <>
                <span className="text-[13px] text-ink-muted">{session.user.email}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await signOut();
                    router.push('/sign-in');
                    router.refresh();
                  }}
                >
                  Sign out
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-6 py-7">{children}</main>
    </div>
  );
}

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">{title}</h1>
        {description ? <p className="mt-1 text-[13px] text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
