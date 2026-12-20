import type { ReactNode } from 'react';
import { cn } from './cn.ts';

export type BadgeVariant =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'blue'
  | 'cyan'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';

export interface BadgeProps {
  label?: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  children?: ReactNode;
}

/** Compact semantic or categorical badge aligned to `--radius-inner` (4px). */
export function Badge({ label, variant = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-inner border px-2 py-0.5 text-xs font-medium leading-tight',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {label ?? children}
    </span>
  );
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-border-hairline bg-surface-muted text-ink-secondary',
  info: 'border-[var(--color-border-blue)] bg-[var(--color-background-blue)] text-[var(--color-text-blue)]',
  blue: 'border-[var(--color-border-blue)] bg-[var(--color-background-blue)] text-[var(--color-text-blue)]',
  success:
    'border-[var(--color-border-green)] bg-[var(--color-background-green)] text-[var(--color-text-green)]',
  green:
    'border-[var(--color-border-green)] bg-[var(--color-background-green)] text-[var(--color-text-green)]',
  warning:
    'border-[var(--color-border-yellow)] bg-[var(--color-background-yellow)] text-[var(--color-text-warning)]',
  yellow:
    'border-[var(--color-border-yellow)] bg-[var(--color-background-yellow)] text-[var(--color-text-warning)]',
  orange:
    'border-[var(--color-border-yellow)] bg-[var(--color-background-yellow)] text-[var(--color-text-warning)]',
  error:
    'border-[var(--color-border-red)] bg-[var(--color-background-red)] text-[var(--color-text-red)]',
  red: 'border-[var(--color-border-red)] bg-[var(--color-background-red)] text-[var(--color-text-red)]',
  cyan: 'border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950 dark:text-cyan-200',
  teal: 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-200',
  purple:
    'border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-900 dark:bg-purple-950 dark:text-purple-200',
  pink: 'border-pink-200 bg-pink-50 text-pink-800 dark:border-pink-900 dark:bg-pink-950 dark:text-pink-200',
};
