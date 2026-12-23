import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  /** Fills the width of its container, which is what every form footer wants. */
  block?: boolean;
};

const sizes = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
} as const;

const variants = {
  primary: 'bg-accent border-accent text-on-accent hover:bg-accent-hover hover:border-accent-hover',
  secondary: 'bg-surface border-line-strong text-ink hover:border-ink-faint hover:bg-sunken',
  ghost: 'bg-transparent border-transparent text-ink-muted hover:text-ink hover:bg-sunken',
  danger: 'bg-surface border-line-strong text-danger hover:border-danger hover:bg-sunken',
} as const;

export function Button({
  variant = 'secondary',
  size = 'md',
  block = false,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center rounded-[var(--radius)] border font-medium',
        'transition-[background-color,border-color,color] duration-150 ease-out',
        'disabled:cursor-not-allowed disabled:opacity-45',
        // A touch target below this is a miss on a phone.
        'min-h-[32px] touch-manipulation',
        sizes[size],
        variants[variant],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
