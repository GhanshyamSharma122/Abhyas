import { useId } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import { cx } from '../../lib/format';
import { AlertCircleIcon } from './Icon';

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export function Textarea({ label, hint, error, className, containerClassName, id, ...rest }: TextareaProps) {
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
      <textarea
        id={fieldId}
        rows={5}
        {...rest}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'min-h-32 w-full resize-y rounded-control border bg-surface px-3.5 py-3 text-base leading-relaxed text-text transition-colors placeholder:text-muted disabled:bg-surface-2 disabled:opacity-60',
          error ? 'border-danger bg-danger-soft/30' : 'border-line-strong hover:border-text/60',
          className,
        )}
      />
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
