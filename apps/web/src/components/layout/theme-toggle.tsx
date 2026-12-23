'use client';

import { useEffect, useState } from 'react';
import { applyTheme, readTheme, type Theme } from '@/lib/theme';
import { cx } from '@/components/ui';

const options: { value: Theme; label: string; title: string }[] = [
  { value: 'light', label: 'Light', title: 'Always light' },
  { value: 'system', label: 'Auto', title: 'Follow the system setting' },
  { value: 'dark', label: 'Dark', title: 'Always dark' },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');
  const [mounted, setMounted] = useState(false);

  // The stored choice is only readable in the browser, and rendering it before
  // hydration would mismatch the server's markup.
  useEffect(() => {
    setTheme(readTheme());
    setMounted(true);
  }, []);

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="flex items-center rounded-[var(--radius)] border border-line p-0.5"
    >
      {options.map((option) => {
        const active = mounted && theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            title={option.title}
            aria-pressed={active}
            onClick={() => {
              applyTheme(option.value);
              setTheme(option.value);
            }}
            className={cx(
              'rounded-[var(--radius-sm)] px-2 py-1 text-micro font-semibold tracking-[0.06em] uppercase',
              'transition-colors duration-150 ease-out',
              active ? 'bg-sunken text-ink' : 'text-ink-faint hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
