import type { CSSProperties, ReactNode } from 'react';
import { cn } from './cn.ts';
import { PADDING_CLASSES } from './v-stack.tsx';
import type { StackSpace } from './v-stack.tsx';

export type CardElevation = 'none' | 'low' | 'med' | 'high';
export type CardVariant = 'default' | 'muted' | 'transparent';

export interface CardProps {
  variant?: CardVariant;
  elevation?: CardElevation;
  padding?: StackSpace | 'none';
  width?: number | string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Hairline-bordered surface container following Starter Stone flat elevation. */
export function Card({
  variant = 'default',
  elevation = 'none',
  padding = 5,
  width,
  className,
  style,
  children,
}: CardProps) {
  let mergedStyle: CSSProperties | undefined = style ? { ...style } : undefined;
  if (width !== undefined) {
    mergedStyle = {
      ...mergedStyle,
      width: typeof width === 'number' ? `${width}px` : width,
    };
  }

  return (
    <div
      className={cn(
        'rounded-container text-ink',
        VARIANT_CLASSES[variant],
        padding === 'none' ? 'p-0' : PADDING_CLASSES[padding],
        ELEVATION_CLASSES[elevation],
        className,
      )}
      style={mergedStyle}
    >
      {children}
    </div>
  );
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'border border-border-hairline bg-surface',
  muted: 'border border-border-hairline bg-surface-muted',
  transparent: 'border border-transparent bg-transparent',
};

const ELEVATION_CLASSES: Record<CardElevation, string> = {
  none: 'shadow-none',
  low: 'shadow-[var(--shadow-low)]',
  med: 'shadow-[var(--shadow-med)]',
  high: 'shadow-[var(--shadow-high)]',
};
