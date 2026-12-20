import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from './cn.ts';

export type BannerStatus = 'info' | 'warning' | 'error' | 'success';

export interface BannerProps {
  status?: BannerStatus;
  container?: 'card' | 'section';
  elevation?: 'none' | 'low' | 'med' | 'high';
  title: string;
  description?: string;
  isDismissable?: boolean;
  onDismiss?: () => void;
  className?: string;
  children?: ReactNode;
}

/** Semantic feedback callout with icon, title, optional description, and actions. */
export function Banner({
  status = 'info',
  container = 'card',
  elevation = 'none',
  title,
  description,
  isDismissable = false,
  onDismiss,
  className,
  children,
}: BannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  const Icon = STATUS_ICONS[status];

  return (
    <div
      role={status === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 border px-4 py-3 text-sm',
        container === 'card' ? 'rounded-element' : 'rounded-container',
        STATUS_CLASSES[status],
        ELEVATION_CLASSES[elevation],
        className,
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="flex flex-col gap-1 min-w-0">
          <p className="font-medium leading-snug">{title}</p>
          {description ? <p className="text-xs opacity-90 leading-relaxed">{description}</p> : null}
          {children ? <div className="mt-1.5">{children}</div> : null}
        </div>
      </div>
      {isDismissable ? (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => {
            setDismissed(true);
            onDismiss?.();
          }}
          className="rounded-inner p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

const STATUS_ICONS = {
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
  success: CheckCircle2,
} as const;

const STATUS_CLASSES: Record<BannerStatus, string> = {
  info: 'border-[var(--color-border-blue)] bg-[var(--color-background-blue)] text-[var(--color-text-blue)]',
  warning:
    'border-[var(--color-border-yellow)] bg-[var(--color-background-yellow)] text-[var(--color-text-warning)]',
  error:
    'border-[var(--color-border-red)] bg-[var(--color-background-red)] text-[var(--color-text-red)]',
  success:
    'border-[var(--color-border-green)] bg-[var(--color-background-green)] text-[var(--color-text-green)]',
};

const ELEVATION_CLASSES: Record<NonNullable<BannerProps['elevation']>, string> = {
  none: 'shadow-none',
  low: 'shadow-[var(--shadow-low)]',
  med: 'shadow-[var(--shadow-med)]',
  high: 'shadow-[var(--shadow-high)]',
};
