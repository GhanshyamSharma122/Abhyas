import { useEffect, useRef } from 'react';
import { errorText } from '../api/http';
import { useGenerationJob } from '../hooks/useJob';
import { en } from '../i18n/en';
import type { GenerationJob } from '../types';
import { Button } from './ui/Button';
import { ErrorState } from './ui/ErrorState';
import { Progress } from './ui/Progress';
import { Spinner } from './ui/Spinner';

export type JobProgressProps = {
  jobId: string;
  /** Called once when the job finishes. */
  onDone: (job: GenerationJob) => void;
  /** Called from "Back" after a failure. */
  onBack: () => void;
};

/** Polls a generation job and shows clear generating progress. */
export function JobProgress({ jobId, onDone, onBack }: JobProgressProps) {
  const query = useGenerationJob(jobId);
  const job = query.data;
  const onDoneRef = useRef(onDone);
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (job && job.status === 'done' && job.result && handledRef.current !== job.id) {
      handledRef.current = job.id;
      onDoneRef.current(job);
    }
  }, [job]);

  const failed = job?.status === 'failed' || (job?.status === 'done' && !job.result);
  if (query.isError || failed) {
    const text = query.isError
      ? errorText(query.error)
      : job?.error?.message || en.errors.generic;
    return (
      <ErrorState
        title={en.common.errorTitle}
        text={text}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {query.isError ? (
              <Button
                variant="secondary"
                onClick={() => {
                  void query.refetch();
                }}
              >
                {en.common.retry}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onBack}>
              {en.common.back}
            </Button>
          </div>
        }
      />
    );
  }

  const progress = Math.max(0, Math.min(100, job?.progress ?? 0));

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-4 rounded-card border border-accent/35 bg-accent-soft px-6 py-10 text-center"
    >
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-accent">
        <Spinner className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-text">{en.newSet.creatingQuestions}</h2>
        <p className="max-w-md text-sm text-muted">{en.newSet.creatingQuestionsHint}</p>
      </div>
      <Progress value={progress} label={en.newSet.creatingQuestions} className="max-w-sm bg-surface" />
      <p className="text-base font-semibold text-text tabular-nums">{progress}%</p>
    </div>
  );
}
