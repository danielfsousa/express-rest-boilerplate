import type { CSSProperties, ReactNode } from 'react';
import { cn } from './cn.ts';

export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type StackJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
export type StackSpace = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface VStackProps {
  gap?: StackSpace;
  padding?: StackSpace;
  align?: StackAlign;
  justify?: StackJustify;
  maxWidth?: number | string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Vertical flex stack aligned to the 4px Starter Stone spacing grid. */
export function VStack({
  gap = 0,
  padding,
  align = 'stretch',
  justify = 'start',
  maxWidth,
  className,
  style,
  children,
}: VStackProps) {
  let mergedStyle: CSSProperties | undefined = style ? { ...style } : undefined;
  if (maxWidth !== undefined) {
    mergedStyle = {
      ...mergedStyle,
      maxWidth: typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth,
    };
  }

  return (
    <div
      className={cn(
        'flex flex-col',
        GAP_CLASSES[gap],
        padding !== undefined ? PADDING_CLASSES[padding] : undefined,
        ALIGN_CLASSES[align],
        JUSTIFY_CLASSES[justify],
        className,
      )}
      style={mergedStyle}
    >
      {children}
    </div>
  );
}

export const GAP_CLASSES: Record<StackSpace, string> = {
  0: 'gap-0',
  1: 'gap-1',
  2: 'gap-2',
  3: 'gap-3',
  4: 'gap-4',
  5: 'gap-5',
  6: 'gap-6',
  8: 'gap-8',
  10: 'gap-10',
  12: 'gap-12',
  xs: 'gap-1',
  sm: 'gap-2',
  md: 'gap-4',
  lg: 'gap-6',
  xl: 'gap-8',
};

export const PADDING_CLASSES: Record<StackSpace, string> = {
  0: 'p-0',
  1: 'p-1',
  2: 'p-2',
  3: 'p-3',
  4: 'p-4',
  5: 'p-5',
  6: 'p-6',
  8: 'p-8',
  10: 'p-10',
  12: 'p-12',
  xs: 'p-1',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-6',
  xl: 'p-8',
};

export const ALIGN_CLASSES: Record<StackAlign, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
  baseline: 'items-baseline',
};

export const JUSTIFY_CLASSES: Record<StackJustify, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  around: 'justify-around',
  evenly: 'justify-evenly',
};
