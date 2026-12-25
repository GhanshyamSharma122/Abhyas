import type { HTMLAttributes } from 'react';
import { cx } from '../../lib/format';

export type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...rest }: CardProps) {
  return <div className={cx('rounded-card border border-line bg-surface p-4 shadow-sm sm:p-5', className)} {...rest} />;
}
