import type { ReactNode } from 'react';
import { en } from '../../i18n/en';
import { cx } from '../../lib/format';
import { Button } from './Button';
import { AlertCircleIcon } from './Icon';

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
        'flex flex-col items-center gap-3 rounded-card border border-danger/35 bg-danger-soft/60 px-6 py-8 text-center',
        className,
      )}
    >
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-danger">
        <AlertCircleIcon className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-text">{title ?? en.common.errorTitle}</h2>
      {text ? <p className="max-w-md text-base text-muted">{text}</p> : null}
      {action ? (
        <div className="mt-1">{action}</div>
      ) : onRetry ? (
        <div className="mt-1">
          <Button variant="secondary" onClick={onRetry}>
            {en.common.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
