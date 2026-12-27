import { useId, useState } from 'react';
import { en } from '../i18n/en';
import { cx } from '../lib/format';
import type { Language } from '../types';
import { SpeakButton } from './SpeakButton';
import { TranslateBlock } from './TranslateBlock';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  InfoIcon,
  XCircleIcon,
  XIcon,
} from './ui/Icon';

export type GradeResultData = {
  attemptId: string | null;
  score: number | null;
  covered: string[];
  missing: string[];
  feedback: string;
};

export type GradeResultProps = {
  result: GradeResultData;
  question: { id: string; answer: string };
  language: Language;
  /** True for topic sets (sourceType === 'topic'): shows the AI note under the model answer. */
  aiGenerated: boolean;
  /** False hides "Show model answer" (viva while a follow-up is pending). */
  canReveal: boolean;
};

/**
 * Graded Q&A result: score band with factual counts, full-bordered covered and
 * missed bands with icons + text labels, feedback, audio playback, and
 * collapsible model answer. Pass key={question.id + ':' + resultNumber} so each
 * new result starts collapsed.
 */
export function GradeResult({ result, question, language, aiGenerated, canReveal }: GradeResultProps) {
  const [revealed, setRevealed] = useState(false);
  const panelId = useId();
  const showPanel = revealed && canReveal;
  const canListen = result.attemptId !== null && result.score !== null && result.feedback.trim() !== '';

  return (
    <div lang={language} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-4">
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-bold tracking-tight text-text tabular-nums">
            {en.grade.score(result.score)}
          </p>
          {result.score === null ? (
            <p className="text-sm text-muted">{en.grade.ungradedNote}</p>
          ) : (
            <p className="text-sm text-muted">{en.grade.checkedBy}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="success" className="tabular-nums">
            <CheckIcon className="h-4 w-4" />
            <span>{en.grade.coveredCount(result.covered.length)}</span>
          </Badge>
          <Badge tone="danger" className="tabular-nums">
            <XIcon className="h-4 w-4" />
            <span>{en.grade.missingCount(result.missing.length)}</span>
          </Badge>
        </div>
      </div>

      {result.covered.length > 0 ? (
        <section className="rounded-control border border-success/30 bg-success-soft p-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-success">
            <CheckCircleIcon className="h-5 w-5" />
            <span>{en.grade.covered}</span>
          </h3>
          <ul className="mt-2.5 space-y-2 text-base leading-relaxed text-text">
            {result.covered.map((item, index) => (
              <li key={index} className="flex items-start gap-2.5">
                <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-success" />
                <span className="min-w-0 flex-1">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.missing.length > 0 ? (
        <section className="rounded-control border border-danger/30 bg-danger-soft p-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-danger">
            <XCircleIcon className="h-5 w-5" />
            <span>{en.grade.missing}</span>
          </h3>
          <ul className="mt-2.5 space-y-2 text-base leading-relaxed text-text">
            {result.missing.map((item, index) => (
              <li key={index} className="flex items-start gap-2.5">
                <XIcon className="mt-1 h-4 w-4 shrink-0 text-danger" />
                <span className="min-w-0 flex-1">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.feedback.trim() ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-base font-semibold text-text">{en.grade.feedbackLabel}</h3>
            <p className="max-w-[68ch] whitespace-pre-wrap text-base leading-relaxed text-text">
              {result.feedback}
            </p>
          </div>
          {canListen ? (
            <div>
              <SpeakButton
                text={result.feedback}
                language={language}
                label={en.grade.listenToFeedback}
              />
            </div>
          ) : null}
          <TranslateBlock text={result.feedback} sourceLanguage={language} />
        </section>
      ) : canListen ? (
        <div>
          <SpeakButton
            text={result.feedback}
            language={language}
            label={en.grade.listenToFeedback}
          />
        </div>
      ) : null}

      {canReveal ? (
        <div className="flex flex-col items-start gap-3 border-t border-line pt-4">
          <Button
            variant="secondary"
            aria-expanded={showPanel}
            aria-controls={panelId}
            onClick={() => setRevealed((value) => !value)}
          >
            <ChevronDownIcon
              className={cx('h-5 w-5 transition-transform duration-150', showPanel && 'rotate-180')}
            />
            <span>{showPanel ? en.grade.hideModelAnswer : en.grade.showModelAnswer}</span>
          </Button>
          <div
            id={panelId}
            className={
              showPanel
                ? 'flex w-full flex-col gap-2 rounded-control border border-line bg-surface-2 p-4'
                : 'hidden'
            }
          >
            <h3 className="text-base font-semibold text-text">{en.grade.modelAnswer}</h3>
            <p className="max-w-[68ch] whitespace-pre-wrap text-base leading-relaxed text-text" lang={language}>
              {question.answer}
            </p>
            {aiGenerated ? (
              <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{en.grade.aiNote}</span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
