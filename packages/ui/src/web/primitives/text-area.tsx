import { useId } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import { cn } from './cn.ts';

export interface TextAreaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'onChange' | 'value'
> {
  label?: string;
  description?: string;
  error?: string;
  value?: string;
  onChange?: (value: string) => void;
  isRequired?: boolean;
  isDisabled?: boolean;
}

/** Accessible multi-line text area following Starter Stone input styling. */
export function TextArea({
  label,
  description,
  error,
  value = '',
  onChange,
  isRequired = false,
  isDisabled = false,
  required,
  disabled,
  rows = 3,
  id: providedId,
  className,
  ...rest
}: TextAreaProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const effectiveRequired = Boolean(isRequired || required);
  const effectiveDisabled = Boolean(isDisabled || disabled);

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
      <textarea
        id={id}
        value={value}
        rows={rows}
        aria-required={effectiveRequired || undefined}
        disabled={effectiveDisabled}
        aria-invalid={Boolean(error) || undefined}
        onChange={(event) => onChange?.(event.target.value)}
        className={cn(
          'w-full rounded-element border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent',
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted',
          error ? 'border-[var(--color-error)]' : 'border-border-strong',
        )}
        {...rest}
      />
      {error ? (
        <span className="text-xs text-[var(--color-text-red)]">{error}</span>
      ) : description ? (
        <span className="text-xs text-ink-secondary">{description}</span>
      ) : null}
    </div>
  );
}
