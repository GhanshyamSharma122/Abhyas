import type { ReactNode } from 'react';
import { en } from '../../i18n/en';
import { cx } from '../../lib/format';
import { Button } from './Button';

export type ErrorStateProps = {
  title?: string;
  text?: string;
  /** Called by the default Retry button. */
  onRetry?: () => void;
  /** Custom action; when omitted and onRetry is set, a Retry button is shown. */
  action?: ReactNode;
  className?: string;
};

export function ErrorState({ title, text, onRetry, action, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cx(
        'flex flex-col items-center gap-2 rounded-card border border-line bg-surface px-6 py-8 text-center',
        className,
      )}
    >
      <h2 className="text-lg font-semibold text-text">{title ?? en.common.errorTitle}</h2>
      {text ? <p className="max-w-md text-sm text-muted">{text}</p> : null}
      {action ? (
        <div className="mt-2">{action}</div>
      ) : onRetry ? (
        <div className="mt-2">
          <Button variant="secondary" onClick={onRetry}>
            {en.common.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
