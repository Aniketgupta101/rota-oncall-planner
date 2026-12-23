'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/components/ui';

export const navItems = [
  { href: '/', label: 'Dashboard' },
  { href: '/rota', label: 'Rota' },
  { href: '/swaps', label: 'Swaps' },
  { href: '/team', label: 'Team' },
  { href: '/holidays', label: 'Holidays' },
] as const;

export function useIsCurrent() {
  const pathname = usePathname();
  return (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
}

/**
 * Five destinations. On a wide screen they sit in the header; below that they
 * become a strip under it that scrolls sideways if it has to, which keeps
 * every destination one tap away instead of two behind a menu button.
 */
export function PrimaryNav({ layout }: { layout: 'bar' | 'strip' }) {
  const isCurrent = useIsCurrent();

  return (
    <nav
      aria-label="Main"
      className={cx(
        layout === 'strip' && 'scroll-x flex gap-1 border-b border-line bg-surface px-3 py-1.5',
        layout === 'bar' && 'flex items-center gap-0.5',
      )}
    >
      {navItems.map((item) => {
        const current = isCurrent(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? 'page' : undefined}
            className={cx(
              'rounded-[var(--radius)] px-2.5 py-1.5 text-sm font-medium whitespace-nowrap',
              'transition-colors duration-150 ease-out',
              current ? 'bg-sunken text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
