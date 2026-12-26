import type { ReactNode } from 'react';
import { cx } from '../../lib/format';
import { BookOpenIcon } from './Icon';

export type EmptyStateProps = {
  title: string;
  text?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
};

export function EmptyState({ title, text, action, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong/60 bg-surface px-6 py-10 text-center',
        className,
      )}
    >
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-muted">
        {icon ?? <BookOpenIcon className="h-6 w-6" />}
      </div>
      <h2 className="text-lg font-semibold text-text">{title}</h2>
      {text ? <p className="max-w-md text-base text-muted">{text}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
