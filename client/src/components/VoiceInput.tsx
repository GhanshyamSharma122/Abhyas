import { useRecorder } from '../hooks/useRecorder';
import { en } from '../i18n/en';
import { cx, formatDuration } from '../lib/format';
import type { Language } from '../types';
import { Button } from './ui/Button';
import { MicIcon, StopIcon } from './ui/Icon';
import { StatusBanner } from './ui/StatusBanner';

export type VoiceInputProps = {
  language: Language;
  /** Called with each finished transcript; append it to the answer text. */
  onTranscript: (text: string) => void;
  className?: string;
};

/**
 * Voice answer input with unmistakable recording, transcribing, and retry
 * states. Hidden when the browser cannot record.
 */
export function VoiceInput({ language, onTranscript, className }: VoiceInputProps) {
  const recorder = useRecorder({ language, onTranscript });

  if (!recorder.supported) return null;

  return (
    <div className={cx('flex flex-col gap-3', className)}>
      {recorder.recording ? (
        <StatusBanner
          tone="danger"
          pulseDot
          title={
            <span className="inline-flex flex-wrap items-center gap-x-2">
              <span>{en.voice.recording}</span>
              <span aria-label={en.voice.timerLabel} className="tabular-nums text-danger">
                {formatDuration(recorder.elapsed)}
              </span>
            </span>
          }
          action={
            <Button variant="danger" onClick={recorder.stop}>
              <StopIcon className="h-4 w-4" />
              <span>{en.voice.stop}</span>
            </Button>
          }
          text={en.voice.recordingHint}
        />
      ) : (
        <Button variant="secondary" onClick={recorder.start} className="w-full sm:w-auto">
          <MicIcon className="h-5 w-5 text-primary" />
          <span>{en.voice.speak}</span>
        </Button>
      )}

      {recorder.uploading && !recorder.pendingRetry ? (
        <StatusBanner
          tone="primary"
          loading
          title={en.voice.transcribing}
          text={en.voice.transcribingHint}
        />
      ) : null}

      {recorder.pendingRetry ? (
        <StatusBanner
          tone="danger"
          title={en.voice.retryFailed}
          action={
            <Button variant="secondary" onClick={recorder.retry}>
              {en.voice.retry}
            </Button>
          }
        />
      ) : null}

      {recorder.error ? <StatusBanner tone="danger" title={recorder.error} /> : null}
    </div>
  );
}
