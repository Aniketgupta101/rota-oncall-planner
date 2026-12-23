'use client';

import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

/**
 * One place that decides how this interface moves.
 *
 * Motion here is for continuity, not for show: a row that fades in as it
 * arrives, a panel that slides a few pixels when it swaps. 180ms is long
 * enough to be seen and short enough that a lead clicking through thirty rows
 * never waits for it.
 *
 * `reducedMotion="user"` drops transform and layout animation for anyone who
 * asked their system for less movement, keeping only opacity.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease: 'easeOut' }}>
      {children}
    </MotionConfig>
  );
}

/** Rows and cards enter with this: a short lift, never a bounce. */
export const enter = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -2 },
} as const;
