import { cx } from '../../lib/format';

export type SkeletonProps = {
  className?: string;
};

/** Quiet tonal loading block that respects prefers-reduced-motion. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('rounded-control bg-surface-2 motion-safe:animate-pulse', className)}
    />
  );
}
