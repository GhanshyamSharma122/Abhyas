import { useRecorder } from '../hooks/useRecorder';
import { en } from '../i18n/en';
import { cx, formatDuration } from '../lib/format';
import type { Language } from '../types';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';

export type VoiceInputProps = {
  language: Language;
  /** Called with each finished transcript; append it to the answer text. */
  onTranscript: (text: string) => void;
  className?: string;
};

/**
 * Voice answer input (plan §20): "🎤 Speak" / "Stop" with a timer,
 * "Transcribing…" while uploading and "Retry" for failed segments.
 * Hidden when the browser cannot record.
 */
export function VoiceInput({ language, onTranscript, className }: VoiceInputProps) {
  const recorder = useRecorder({ language, onTranscript });

  if (!recorder.supported) return null;

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-3">
        {recorder.recording ? (
          <>
            <span className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-text">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />
              <span aria-label={en.voice.timerLabel}>{formatDuration(recorder.elapsed)}</span>
            </span>
            <Button variant="secondary" onClick={recorder.stop}>
              {en.voice.stop}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={recorder.start}>
            {en.voice.speak}
          </Button>
        )}
        {recorder.uploading && !recorder.pendingRetry ? (
          <span className="inline-flex items-center gap-2 text-sm text-muted">
            <Spinner className="h-4 w-4" />
            {en.voice.transcribing}
          </span>
        ) : null}
      </div>
      {recorder.pendingRetry ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-danger">{en.voice.retryFailed}</span>
          <Button variant="secondary" onClick={recorder.retry}>
            {en.voice.retry}
          </Button>
        </div>
      ) : null}
      {recorder.error ? (
        <p role="alert" className="text-sm text-danger">
          {recorder.error}
        </p>
      ) : null}
    </div>
  );
}
