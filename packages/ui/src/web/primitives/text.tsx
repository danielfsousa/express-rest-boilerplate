import type { ReactNode } from 'react';
import { cn } from './cn.ts';

export type TextColor =
  | 'primary'
  | 'secondary'
  | 'disabled'
  | 'muted'
  | 'accent'
  | 'info'
  | 'success'
  | 'warning'
  | 'error';

export type TextType = 'large' | 'body' | 'label' | 'supporting' | 'code';
export type TextSize = 'xs' | 'sm' | 'md' | 'lg';
export type TextWeight = 'normal' | 'medium' | 'semibold' | 'bold';

export interface TextProps {
  color?: TextColor;
  type?: TextType;
  size?: TextSize;
  weight?: TextWeight;
  as?: 'p' | 'span' | 'div' | 'code';
  className?: string;
  children?: ReactNode;
}

/** Body, label, supporting, and inline code typography primitive. */
export function Text({
  color = 'primary',
  type = 'body',
  size,
  weight,
  as = 'span',
  className,
  children,
}: TextProps) {
  const Component = as;
  return (
    <Component
      className={cn(
        TYPE_CLASSES[type],
        size ? SIZE_CLASSES[size] : undefined,
        COLOR_CLASSES[color],
        weight ? WEIGHT_CLASSES[weight] : undefined,
        className,
      )}
    >
      {children}
    </Component>
  );
}

const TYPE_CLASSES: Record<TextType, string> = {
  large: 'text-base leading-normal font-normal',
  body: 'text-sm leading-normal font-normal',
  label: 'text-sm leading-normal font-medium',
  supporting: 'text-xs leading-relaxed font-normal',
  code: 'font-mono text-xs leading-normal',
};

const SIZE_CLASSES: Record<TextSize, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
};

const COLOR_CLASSES: Record<TextColor, string> = {
  primary: 'text-ink',
  secondary: 'text-ink-secondary',
  disabled: 'text-ink-muted',
  muted: 'text-ink-muted',
  accent: 'text-accent',
  info: 'text-[var(--color-text-blue)]',
  success: 'text-[var(--color-text-green)]',
  warning: 'text-[var(--color-text-warning)]',
  error: 'text-[var(--color-text-red)]',
};

const WEIGHT_CLASSES: Record<TextWeight, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
};
