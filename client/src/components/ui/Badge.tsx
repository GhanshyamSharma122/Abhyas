import type { ReactNode } from 'react';
import { cx } from '../../lib/format';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'danger';

export type BadgeProps = {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
};

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-bg text-muted',
  primary: 'border-transparent bg-primary/10 text-primary',
  success: 'border-transparent bg-success/10 text-success',
  danger: 'border-transparent bg-danger/10 text-danger',
};

export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}
    >
      {children}
    </span>
  );
}
