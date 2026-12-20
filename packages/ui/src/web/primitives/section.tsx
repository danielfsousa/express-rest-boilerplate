import type { ReactNode } from 'react';
import { cn } from './cn.ts';
import { PADDING_CLASSES } from './v-stack.tsx';
import type { StackSpace } from './v-stack.tsx';

export type SectionVariant = 'section' | 'muted' | 'transparent';
export type SectionDividerEdge = 'top' | 'bottom';

export interface SectionProps {
  variant?: SectionVariant;
  padding?: StackSpace;
  dividers?: Array<SectionDividerEdge>;
  className?: string;
  children?: ReactNode;
}

/** Semantic `<section>` container with Starter Stone vertical rhythm. */
export function Section({
  variant = 'section',
  padding = 5,
  dividers,
  className,
  children,
}: SectionProps) {
  const hasTopDivider = dividers?.includes('top');
  const hasBottomDivider = dividers?.includes('bottom');

  return (
    <section
      className={cn(
        'text-ink',
        dividers ? 'rounded-none border-x-0' : 'rounded-container',
        VARIANT_CLASSES[variant],
        hasTopDivider ? 'border-t border-t-border-hairline' : undefined,
        hasBottomDivider ? 'border-b border-b-border-hairline' : undefined,
        PADDING_CLASSES[padding],
        className,
      )}
    >
      {children}
    </section>
  );
}

const VARIANT_CLASSES: Record<SectionVariant, string> = {
  section: 'border border-border-hairline bg-surface',
  muted: 'border border-border-hairline bg-surface-muted',
  transparent: 'border border-transparent bg-transparent',
};
