import type { ReactNode } from 'react';
import { cn } from './cn.ts';
import { Heading } from './heading.tsx';
import { Text } from './text.tsx';

export interface EmptyStateProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  isCompact?: boolean;
  className?: string;
}

/** Standardized empty-state container with title, description, and optional actions. */
export function EmptyState({
  title,
  description,
  actions,
  isCompact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-container border border-dashed border-border-strong bg-surface-muted/40 text-center',
        isCompact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
        className,
      )}
    >
      <Heading level={3}>{title}</Heading>
      {description ? (
        <Text color="secondary" className="max-w-md">
          {description}
        </Text>
      ) : null}
      {actions ? <div className="mt-2 flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
