import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { cn } from './cn.ts';
import { Spinner } from './spinner.tsx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  elevation?: 'none' | 'low' | 'med' | 'high';
  isLoading?: boolean;
  isDisabled?: boolean;
  endContent?: ReactNode;
  endBadge?: ReactNode;
  onPress?: (event: MouseEvent<HTMLButtonElement>) => void;
  children?: ReactNode;
}

/** Interactive button primitive with Starter Stone variants and loading state. */
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  elevation = 'none',
  isLoading = false,
  isDisabled = false,
  disabled,
  endContent,
  endBadge,
  type = 'button',
  onClick,
  onPress,
  className,
  children,
  ...rest
}: ButtonProps) {
  const effectiveDisabled = Boolean(disabled || isDisabled || isLoading);
  const trailing = endContent ?? endBadge;

  function handleClick(event: MouseEvent<HTMLButtonElement>): void {
    if (effectiveDisabled) {
      return;
    }
    onClick?.(event);
    onPress?.(event);
  }

  const classes = cn(
    'inline-flex items-center justify-center gap-2 rounded-element font-medium transition-colors cursor-pointer select-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    ELEVATION_CLASSES[elevation],
    className,
  );

  const content = (
    <>
      {isLoading ? <Spinner size="sm" /> : null}
      <span>{label ?? children}</span>
      {trailing ? <span className="ml-0.5">{trailing}</span> : null}
    </>
  );

  if (type === 'submit') {
    return (
      <button
        type="submit"
        disabled={effectiveDisabled}
        aria-busy={isLoading || undefined}
        onClick={handleClick}
        className={classes}
        {...rest}
      >
        {content}
      </button>
    );
  }

  if (type === 'reset') {
    return (
      <button
        type="reset"
        disabled={effectiveDisabled}
        aria-busy={isLoading || undefined}
        onClick={handleClick}
        className={classes}
        {...rest}
      >
        {content}
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={effectiveDisabled}
      aria-busy={isLoading || undefined}
      onClick={handleClick}
      className={classes}
      {...rest}
    >
      {content}
    </button>
  );
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border border-transparent bg-accent text-on-accent hover:opacity-90',
  secondary: 'border border-border-strong bg-surface text-ink hover:bg-surface-muted',
  ghost: 'border border-transparent bg-transparent text-ink hover:bg-surface-muted',
  destructive: 'border border-transparent bg-[var(--color-error)] text-white hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
};

const ELEVATION_CLASSES: Record<NonNullable<ButtonProps['elevation']>, string> = {
  none: 'shadow-none',
  low: 'shadow-[var(--shadow-low)]',
  med: 'shadow-[var(--shadow-med)]',
  high: 'shadow-[var(--shadow-high)]',
};
