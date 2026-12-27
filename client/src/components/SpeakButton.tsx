import { useEffect } from 'react';
import { useAudio } from '../hooks/useAudio';
import { en } from '../i18n/en';
import { isTtsSupported, toSpeechText } from '../lib/format';
import type { Language } from '../types';
import { Button } from './ui/Button';
import type { ButtonVariant } from './ui/Button';
import { PlayIcon, SpeakerIcon, StopIcon } from './ui/Icon';

export type SpeakButtonProps = {
  text: string;
  language: Language;
  /** Idle label; defaults to "Listen to feedback". */
  label?: string;
  /** Start reading as soon as the button appears ("Read questions aloud" and viva questions). */
  autoPlay?: boolean;
  variant?: ButtonVariant;
  className?: string;
};

/**
 * Reads text aloud through POST /speech (plan §25.2). Always shows icon + text
 * label for idle, loading, playing ("Stop"), and ready ("Tap to play").
 * Hidden when the language is not supported by Bulbul v4 Flash (e.g. Nepali).
 */
export function SpeakButton({
  text,
  language,
  label,
  autoPlay = false,
  variant = 'secondary',
  className,
}: SpeakButtonProps) {
  const { state, play, replay, stop } = useAudio();
  const supported = isTtsSupported(language);
  const speech = toSpeechText(text);
  const idleLabel = label ?? en.grade.listenToFeedback;

  useEffect(() => {
    if (autoPlay && supported) play(speech, language);
  }, [autoPlay, supported, speech, language, play]);

  if (!supported) return null;

  if (state === 'loading') {
    return (
      <Button variant={variant} loading className={className}>
        <span>{en.grade.readingAloud}</span>
      </Button>
    );
  }
  if (state === 'playing') {
    return (
      <Button variant={variant} onClick={stop} className={className}>
        <StopIcon className="h-4 w-4 text-danger" />
        <span>{en.grade.stop}</span>
      </Button>
    );
  }
  if (state === 'ready') {
    return (
      <Button variant={variant} onClick={replay} className={className}>
        <PlayIcon className="h-4 w-4 text-primary" />
        <span>{en.grade.tapToPlay}</span>
      </Button>
    );
  }
  return (
    <Button variant={variant} onClick={() => play(speech, language)} className={className}>
      <SpeakerIcon className="h-5 w-5" />
      <span>{idleLabel}</span>
    </Button>
  );
}
