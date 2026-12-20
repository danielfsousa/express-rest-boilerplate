import { cn } from './cn.ts';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type SpinnerShade = 'default' | 'subtle' | 'inverted';

export interface SpinnerProps {
  size?: SpinnerSize;
  shade?: SpinnerShade;
  label?: string;
  className?: string;
}

/** Accessible loading indicator. */
export function Spinner({
  size = 'md',
  shade = 'default',
  label = 'Loading',
  className,
}: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        'inline-block animate-spin rounded-full border-2 border-t-transparent',
        SIZE_CLASSES[size],
        SHADE_CLASSES[shade],
        className,
      )}
    />
  );
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-9 w-9',
};

const SHADE_CLASSES: Record<SpinnerShade, string> = {
  default: 'border-current',
  subtle: 'border-ink-muted',
  inverted: 'border-on-accent',
};
