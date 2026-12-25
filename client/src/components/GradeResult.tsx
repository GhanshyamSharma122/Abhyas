import { useId, useState } from 'react';
import { en } from '../i18n/en';
import type { Language } from '../types';
import { SpeakButton } from './SpeakButton';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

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
 * Graded Q&A result card (plan §25.1–25.2). Order: score, "Covered",
 * "Missing", feedback, "Listen to feedback", "Show model answer".
 * Give it key={question.id + ':' + resultNumber} so every new result starts
 * collapsed.
 */
export function GradeResult({ result, question, language, aiGenerated, canReveal }: GradeResultProps) {
  const [revealed, setRevealed] = useState(false);
  const panelId = useId();
  const showPanel = revealed && canReveal;
  const canListen = result.attemptId !== null && result.score !== null && result.feedback.trim() !== '';

  return (
    <Card lang={language} className="flex flex-col gap-4">
      <p className="text-2xl font-bold text-text">{en.grade.score(result.score)}</p>

      {result.covered.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-success">{en.grade.covered}</h3>
          <ul className="list-disc space-y-1 pl-5 text-text">
            {result.covered.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.missing.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-danger">{en.grade.missing}</h3>
          <ul className="list-disc space-y-1 pl-5 text-text">
            {result.missing.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.feedback.trim() ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-text">{en.grade.feedbackLabel}</h3>
          <p className="whitespace-pre-wrap text-text">{result.feedback}</p>
        </section>
      ) : null}

      {canListen ? <SpeakButton text={result.feedback} language={language} label={en.grade.listenToFeedback} /> : null}

      {canReveal ? (
        <div className="flex flex-col items-start gap-3">
          <Button
            variant="secondary"
            aria-expanded={showPanel}
            aria-controls={panelId}
            onClick={() => setRevealed((value) => !value)}
          >
            {showPanel ? en.grade.hideModelAnswer : en.grade.showModelAnswer}
          </Button>
          <div
            id={panelId}
            className={
              showPanel
                ? 'flex w-full flex-col gap-1.5 rounded-control border border-line bg-bg p-3'
                : 'hidden'
            }
          >
            <h3 className="text-sm font-semibold text-text">{en.grade.modelAnswer}</h3>
            <p className="whitespace-pre-wrap text-text" lang={language}>
              {question.answer}
            </p>
            {aiGenerated ? <p className="text-sm text-muted">{en.grade.aiNote}</p> : null}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
