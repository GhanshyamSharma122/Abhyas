import { cx } from '../../lib/format';

export type SpinnerProps = {
  className?: string;
  /** When set, the spinner is announced as a status with this label. */
  label?: string;
};

export function Spinner({ className, label }: SpinnerProps) {
  return (
    <span
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx(
        'inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
    />
  );
}
