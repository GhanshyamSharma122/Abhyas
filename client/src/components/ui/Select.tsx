import { useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { cx } from '../../lib/format';
import { AlertCircleIcon } from './Icon';

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export function Select({ label, hint, error, className, containerClassName, id, children, ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx('flex flex-col gap-1.5', containerClassName)}>
      {label ? (
        <label htmlFor={fieldId} className="text-sm font-semibold text-text">
          {label}
        </label>
      ) : null}
      <select
        id={fieldId}
        {...rest}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'min-h-12 w-full rounded-control border bg-surface px-3.5 py-2.5 text-base text-text transition-colors disabled:bg-surface-2 disabled:opacity-60',
          error ? 'border-danger bg-danger-soft/30' : 'border-line-strong hover:border-text/60',
          className,
        )}
      >
        {children}
      </select>
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium text-danger">
          <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
