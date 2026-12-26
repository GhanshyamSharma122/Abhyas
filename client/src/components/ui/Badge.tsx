import type { ReactNode } from 'react';
import { cx } from '../../lib/format';

export type BadgeTone = 'neutral' | 'primary' | 'accent' | 'success' | 'danger';

export type BadgeProps = {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
};

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-surface-2 text-muted',
  primary: 'border-primary/20 bg-primary-soft text-primary',
  accent: 'border-accent/25 bg-accent-soft text-accent',
  success: 'border-success/25 bg-success-soft text-success',
  danger: 'border-danger/25 bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium leading-snug',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
