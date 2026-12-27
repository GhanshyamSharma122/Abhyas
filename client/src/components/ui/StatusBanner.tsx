import type { ReactNode } from 'react';
import { cx } from '../../lib/format';
import { AlertCircleIcon, CheckCircleIcon, InfoIcon } from './Icon';
import { Spinner } from './Spinner';

export type StatusBannerTone = 'primary' | 'accent' | 'success' | 'danger' | 'neutral';

export type StatusBannerProps = {
  tone?: StatusBannerTone;
  /** Optional loading spinner replaces the leading status icon. */
  loading?: boolean;
  /** Optional live recording dot replaces the leading icon. */
  pulseDot?: boolean;
  /** Concise main status message. */
  title: ReactNode;
  /** Optional supporting explanation or next step. */
  text?: ReactNode;
  /** Optional trailing action button (e.g. Stop, Retry). */
  action?: ReactNode;
  role?: 'status' | 'alert';
  className?: string;
};

const tones: Record<StatusBannerTone, { box: string; icon: string }> = {
  primary: {
    box: 'border-primary/35 bg-primary-soft text-text',
    icon: 'text-primary',
  },
  accent: {
    box: 'border-accent/40 bg-accent-soft text-text',
    icon: 'text-accent',
  },
  success: {
    box: 'border-success/35 bg-success-soft text-text',
    icon: 'text-success',
  },
  danger: {
    box: 'border-danger/40 bg-danger-soft text-text',
    icon: 'text-danger',
  },
  neutral: {
    box: 'border-line bg-surface-2 text-text',
    icon: 'text-muted',
  },
};

function DefaultIcon({ tone }: { tone: StatusBannerTone }) {
  if (tone === 'success') return <CheckCircleIcon className="h-5 w-5" />;
  if (tone === 'danger') return <AlertCircleIcon className="h-5 w-5" />;
  return <InfoIcon className="h-5 w-5" />;
}

/**
 * Full-bordered tinted status banner for recording, uploading, OCR, generating,
 * grading, hints, and inline errors. Never relies on color alone.
 */
export function StatusBanner({
  tone = 'primary',
  loading = false,
  pulseDot = false,
  title,
  text,
  action,
  role,
  className,
}: StatusBannerProps) {
  const palette = tones[tone];
  const resolvedRole = role ?? (tone === 'danger' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      aria-live={resolvedRole === 'status' ? 'polite' : undefined}
      className={cx(
        'flex flex-wrap items-center justify-between gap-3 rounded-control border px-4 py-3',
        palette.box,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
        <span className={cx('mt-0.5 inline-flex shrink-0 items-center justify-center', palette.icon)}>
          {loading ? (
            <Spinner className="h-5 w-5" />
          ) : pulseDot ? (
            <span className="h-3 w-3 rounded-full bg-danger motion-safe:animate-pulse" aria-hidden="true" />
          ) : (
            <DefaultIcon tone={tone} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-base font-semibold leading-snug text-text">{title}</p>
          {text ? <p className="mt-0.5 text-sm leading-relaxed text-muted">{text}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
