import type { ReactNode } from 'react';
import { cn } from './cn.ts';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type HeadingType = 'display-1' | 'display-2' | 'display-3';

export interface HeadingProps {
  level?: HeadingLevel;
  type?: HeadingType;
  className?: string;
  children?: ReactNode;
}

/** Semantic heading primitive using Montserrat display typography. */
export function Heading({ level = 2, type, className, children }: HeadingProps) {
  const Tag = `h${level}` as const;
  return (
    <Tag
      className={cn(
        'font-heading text-ink tracking-tight',
        type ? DISPLAY_CLASSES[type] : LEVEL_CLASSES[level],
        className,
      )}
    >
      {children}
    </Tag>
  );
}

const LEVEL_CLASSES: Record<HeadingLevel, string> = {
  1: 'text-2xl font-semibold leading-snug',
  2: 'text-xl font-semibold leading-snug',
  3: 'text-[1.0625rem] font-semibold leading-snug',
  4: 'text-sm font-semibold leading-normal',
  5: 'text-xs font-semibold uppercase tracking-wide leading-normal',
  6: 'text-xs font-medium uppercase tracking-wide leading-normal text-ink-secondary',
};

const DISPLAY_CLASSES: Record<HeadingType, string> = {
  'display-1': 'text-4xl font-semibold leading-tight',
  'display-2': 'text-3xl font-semibold leading-tight',
  'display-3': 'text-2xl font-semibold leading-snug',
};
