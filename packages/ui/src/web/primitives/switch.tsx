import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { useId } from 'react';
import { cn } from './cn.ts';
import { Spinner } from './spinner.tsx';

export interface SwitchProps {
  label: string;
  description?: string;
  value?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  isDisabled?: boolean;
  isLoading?: boolean;
  className?: string;
}

/** Accessible toggle switch built on `@base-ui/react/switch`. */
export function Switch({
  label,
  description,
  value,
  checked,
  onChange,
  isDisabled = false,
  isLoading = false,
  className,
}: SwitchProps) {
  const id = useId();
  const isChecked = value ?? checked ?? false;
  const disabled = isDisabled || isLoading;

  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="flex flex-col gap-0.5">
        <label
          htmlFor={id}
          className={cn(
            'text-sm font-medium text-ink select-none',
            disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          )}
        >
          {label}
        </label>
        {description ? <span className="text-xs text-ink-secondary">{description}</span> : null}
      </div>
      <div className="flex items-center gap-2 pt-0.5">
        {isLoading ? <Spinner size="sm" /> : null}
        <BaseSwitch.Root
          id={id}
          checked={isChecked}
          disabled={disabled}
          onCheckedChange={(nextChecked) => onChange?.(nextChecked)}
          className={cn(
            'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            'disabled:cursor-not-allowed disabled:opacity-50',
            isChecked ? 'border-transparent bg-accent' : 'border-border-strong bg-surface-muted',
          )}
        >
          <BaseSwitch.Thumb
            className={cn(
              'pointer-events-none block h-4 w-4 rounded-full transition-transform',
              isChecked ? 'translate-x-4 bg-on-accent' : 'translate-x-0.5 bg-surface',
            )}
          />
        </BaseSwitch.Root>
      </div>
    </div>
  );
}
