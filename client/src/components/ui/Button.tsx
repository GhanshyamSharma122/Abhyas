import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/format';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  children: ReactNode;
};

const base =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control px-4 py-2.5 text-center text-base font-semibold leading-snug transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary shadow-sm hover:bg-primary-hover disabled:border disabled:border-line disabled:bg-surface-2 disabled:text-muted disabled:opacity-100 disabled:shadow-none',
  secondary: 'border border-line-strong bg-surface text-text hover:bg-surface-2',
  ghost: 'bg-transparent text-text hover:bg-surface-2',
  danger: 'bg-danger text-on-primary shadow-sm hover:brightness-95',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isBusyPrimary = loading && variant === 'primary';
  return (
    <button
      type={type}
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        base,
        variants[variant],
        isBusyPrimary && 'disabled:border-transparent disabled:bg-primary disabled:text-on-primary disabled:opacity-90',
        className,
      )}
    >
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}
