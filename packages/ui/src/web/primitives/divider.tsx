import { cn } from './cn.ts';

export type DividerVariant = 'subtle' | 'strong';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  variant?: DividerVariant;
  className?: string;
}

/** Hairline 1px surface separator. */
export function Divider({
  orientation = 'horizontal',
  variant = 'subtle',
  className,
}: DividerProps) {
  const colorClass = variant === 'strong' ? 'bg-border-strong' : 'bg-border-hairline';

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cn('w-px self-stretch', colorClass, className)}
      />
    );
  }
  return <hr className={cn('h-px w-full border-0', colorClass, className)} />;
}
