import { cn } from './cn.ts';

export type StatusDotVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

export interface StatusDotProps {
  variant?: StatusDotVariant;
  label?: string;
  isPulsing?: boolean;
  className?: string;
}

/** Small circular status indicator meant to be paired with visible text. */
export function StatusDot({
  variant = 'neutral',
  label,
  isPulsing = false,
  className,
}: StatusDotProps) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      className={cn(
        'inline-block h-2 w-2 shrink-0 rounded-full',
        VARIANT_CLASSES[variant],
        isPulsing ? 'animate-pulse' : undefined,
        className,
      )}
    />
  );
}

const VARIANT_CLASSES: Record<StatusDotVariant, string> = {
  neutral: 'bg-ink-muted',
  accent: 'bg-[var(--color-info)]',
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
  error: 'bg-[var(--color-error)]',
};
