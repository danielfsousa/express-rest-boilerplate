import { Input as BaseInput } from '@base-ui/react/input';
import { X } from 'lucide-react';
import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from './cn.ts';

export interface TextInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'value'
> {
  label?: string;
  description?: string;
  error?: string;
  value?: string;
  onChange?: (value: string) => void;
  hasClear?: boolean;
  isRequired?: boolean;
  isDisabled?: boolean;
}

/** Accessible single-line text input built on `@base-ui/react/input`. */
export function TextInput({
  label,
  description,
  error,
  value = '',
  onChange,
  hasClear = false,
  isRequired = false,
  isDisabled = false,
  required,
  disabled,
  id: providedId,
  className,
  ...rest
}: TextInputProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const effectiveRequired = Boolean(isRequired || required);
  const effectiveDisabled = Boolean(isDisabled || disabled);
  const showClear = hasClear && !effectiveDisabled && value.length > 0;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {effectiveRequired ? (
            <span className="ml-0.5 text-[var(--color-error)]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <div className="relative">
        <BaseInput
          id={id}
          value={value}
          aria-required={effectiveRequired || undefined}
          disabled={effectiveDisabled}
          aria-invalid={Boolean(error) || undefined}
          onChange={(event) => onChange?.(event.target.value)}
          className={cn(
            'h-9 w-full rounded-element border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent',
            'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted',
            showClear ? 'pr-8' : undefined,
            error ? 'border-[var(--color-error)]' : 'border-border-strong',
          )}
          {...rest}
        />
        {showClear ? (
          <button
            type="button"
            aria-label="Clear input"
            onClick={() => onChange?.('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-inner p-0.5 text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {error ? (
        <span className="text-xs text-[var(--color-text-red)]">{error}</span>
      ) : description ? (
        <span className="text-xs text-ink-secondary">{description}</span>
      ) : null}
    </div>
  );
}
