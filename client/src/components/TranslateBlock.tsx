import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { errorText } from '../api/http';
import { translateText } from '../api/media';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import type { Language } from '../types';
import { SpeakButton } from './SpeakButton';
import { Button } from './ui/Button';
import { Select } from './ui/Select';
import { StatusBanner } from './ui/StatusBanner';

const LANGUAGE_CODES = Object.keys(en.languages) as Language[];

export type TranslateBlockProps = {
  text: string;
  sourceLanguage: Language;
};

/**
 * Reusable "Read in another language" toggle using Sarvam Translate (max 2,000 chars).
 * Keeps original text intact and displays translated output inline.
 */
export function TranslateBlock({ text, sourceLanguage }: TranslateBlockProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const defaultTarget: Language =
    user?.settings?.language && user.settings.language !== sourceLanguage
      ? user.settings.language
      : sourceLanguage === 'en-IN'
        ? 'hi-IN'
        : 'en-IN';
  const [target, setTarget] = useState<Language>(defaultTarget);

  const clipped = text.trim().slice(0, 2000);

  const mutation = useMutation({
    mutationFn: () =>
      translateText({
        text: clipped,
        sourceLanguage,
        targetLanguage: target,
      }),
  });

  if (!clipped) return null;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button
          variant="ghost"
          onClick={() => setOpen((v) => !v)}
          className="px-2"
        >
          <span>{open ? en.translate.hide : en.translate.button}</span>
        </Button>
      </div>

      {open ? (
        <div className="flex flex-col gap-3 rounded-control border border-line bg-surface-2 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Select
                label={en.translate.targetLabel}
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value as Language);
                  mutation.reset();
                }}
                disabled={mutation.isPending}
              >
                {LANGUAGE_CODES.filter((code) => code !== sourceLanguage).map((code) => (
                  <option key={code} value={code}>
                    {en.languages[code]}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="secondary"
              loading={mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? en.translate.translating : en.translate.translateNow}
            </Button>
          </div>

          {mutation.isError ? (
            <StatusBanner tone="danger" title={errorText(mutation.error)} />
          ) : null}

          {mutation.data ? (
            <div className="flex flex-col gap-2.5 border-t border-line pt-3">
              <p className="text-sm font-semibold text-muted">
                {en.translate.heading(en.languages[mutation.data.targetLanguage])} · {en.translate.byline}
              </p>
              <p
                lang={mutation.data.targetLanguage}
                className="whitespace-pre-wrap text-base leading-relaxed text-text"
              >
                {mutation.data.text}
              </p>
              <div>
                <SpeakButton
                  text={mutation.data.text}
                  language={mutation.data.targetLanguage}
                  label={en.learn.listenLesson}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
