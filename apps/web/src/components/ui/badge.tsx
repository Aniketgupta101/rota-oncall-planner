import type { ReactNode } from 'react';
import { cx } from './cx';

export type Tone = 'neutral' | 'accent' | 'weekend' | 'night' | 'holiday' | 'danger';

const tones: Record<Tone, string> = {
  neutral: 'text-ink-faint before:bg-line-strong',
  accent: 'text-accent before:bg-accent',
  weekend: 'text-weekend before:bg-weekend',
  night: 'text-night before:bg-night',
  holiday: 'text-holiday before:bg-holiday',
  danger: 'text-danger before:bg-danger',
};

/**
 * A state marker always carries its word. Colour alone fails anyone who cannot
 * separate these hues, and a rota is read in a hurry.
 *
 * Deliberately not a filled pill: a month is thirty one rows, most carrying two
 * or three of these, and tinted pills at that density turn the table into
 * confetti and bury the row that matters. A short rule in the state's colour
 * reads as annotation on a document.
 */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 text-micro font-semibold tracking-[0.08em] whitespace-nowrap uppercase',
        "before:block before:h-2.5 before:w-[2px] before:content-['']",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
