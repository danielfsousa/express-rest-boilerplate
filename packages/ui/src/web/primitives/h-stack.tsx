import type { CSSProperties, ReactNode } from 'react';
import { cn } from './cn.ts';
import { ALIGN_CLASSES, GAP_CLASSES, JUSTIFY_CLASSES, PADDING_CLASSES } from './v-stack.tsx';
import type { StackAlign, StackJustify, StackSpace } from './v-stack.tsx';

export type StackWrap = 'nowrap' | 'wrap' | 'wrap-reverse';

export interface HStackProps {
  gap?: StackSpace;
  padding?: StackSpace;
  align?: StackAlign;
  justify?: StackJustify;
  wrap?: StackWrap;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Horizontal flex stack aligned to the 4px Starter Stone spacing grid. */
export function HStack({
  gap = 0,
  padding,
  align = 'stretch',
  justify = 'start',
  wrap = 'nowrap',
  className,
  style,
  children,
}: HStackProps) {
  return (
    <div
      className={cn(
        'flex flex-row',
        GAP_CLASSES[gap],
        padding !== undefined ? PADDING_CLASSES[padding] : undefined,
        ALIGN_CLASSES[align],
        JUSTIFY_CLASSES[justify],
        WRAP_CLASSES[wrap],
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}

const WRAP_CLASSES: Record<StackWrap, string> = {
  nowrap: 'flex-nowrap',
  wrap: 'flex-wrap',
  'wrap-reverse': 'flex-wrap-reverse',
};
