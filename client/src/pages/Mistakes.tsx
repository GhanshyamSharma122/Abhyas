import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteMistake, listMistakes, patchMistake } from '../api/mistakes';
import { errorText } from '../api/http';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  PlayIcon,
  TrashIcon,
  XIcon,
} from '../components/ui/Icon';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { cx, formatDate, optionLetter } from '../lib/format';
import { clearMistakesSession, createMistakesSession, loadMistakesSession, saveMistakesSession } from '../lib/storage';
import type { MistakesSession } from '../lib/storage';

/** /mistakes — review list with resume prompt, plus focused practice session. */
export function Mistakes() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [savedSession, setSavedSession] = useState<MistakesSession | null>(null);
  const [session, setSession] = useState<MistakesSession | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [doneTotal, setDoneTotal] = useState<number | null>(null);

  const query = useQuery({ queryKey: ['mistakes'], queryFn: listMistakes });
  const change = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { mastered: boolean } | { wrongAnswer: number } }) =>
      patchMistake(id, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['mistakes'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  useEffect(() => {
    if (!user || !query.data || session || savedSession) return;
    const openIds = new Set(query.data.filter((item) => !item.mastered).map((item) => item.id));
    const existing = loadMistakesSession(user.id, openIds);
    if (existing) setSavedSession(existing);
  }, [query.data, savedSession, session, user]);

  useEffect(() => {
    if (session && user) saveMistakesSession(user.id, session);
  }, [session, user]);

  if (query.isPending) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-5" role="status" aria-label={en.common.loading}>
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        text={errorText(query.error)}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const mistakes = query.data.filter((item) => !item.mastered);

  if (doneTotal !== null) {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5">
        <Card className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircleIcon className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold text-text">{en.mistakes.practiceTitle}</h1>
          <p className="text-lg text-text tabular-nums">{en.mistakes.done(correctCount, doneTotal)}</p>
          <Button
            onClick={() => {
              setDoneTotal(null);
              setCorrectCount(0);
              setSession(null);
            }}
          >
            <ArrowLeftIcon className="h-4 w-4" />
            <span>{en.mistakes.back}</span>
          </Button>
        </Card>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.common.mistakes}</h1>
          {mistakes.length > 0 ? (
            <Button
              onClick={() => {
                setCorrectCount(0);
                setChecked(false);
                setSelected(null);
                setSavedSession(null);
                setSession(createMistakesSession(mistakes.map((item) => item.id)));
              }}
            >
              <PlayIcon className="h-4 w-4" />
              <span>{en.mistakes.start}</span>
            </Button>
          ) : null}
        </div>

        {savedSession ? (
          <StatusBanner
            tone="accent"
            title={en.mistakes.resumePrompt}
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (user) clearMistakesSession(user.id);
                    setSavedSession(null);
                  }}
                >
                  {en.mistakes.discard}
                </Button>
                <Button
                  onClick={() => {
                    setSession(savedSession);
                    setSavedSession(null);
                  }}
                >
                  {en.mistakes.resume}
                </Button>
              </div>
            }
          />
        ) : null}

        {mistakes.length === 0 ? (
          <EmptyState
            icon={<CheckCircleIcon className="h-6 w-6 text-success" />}
            title={en.mistakes.empty}
          />
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
            {mistakes.map((mistake) => (
              <article key={mistake.id} className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-base font-semibold leading-snug text-text">{mistake.question}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
                    <Badge tone="danger" className="tabular-nums">
                      {en.mistakes.missed(mistake.wrongCount)}
                    </Badge>
                    <span>{en.mistakes.lastMissed(formatDate(mistake.lastWrongAt))}</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  className="self-start !text-danger hover:!bg-danger-soft"
                  onClick={() => {
                    void deleteMistake(mistake.id).then(() => qc.invalidateQueries({ queryKey: ['mistakes'] }));
                  }}
                >
                  <TrashIcon className="h-4 w-4" />
                  <span>{en.mistakes.remove}</span>
                </Button>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  const currentId = session.ids[session.index];
  const current = mistakes.find((item) => item.id === currentId);
  if (!current) {
    if (user) clearMistakesSession(user.id);
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5">
        <Card className="flex flex-col items-start gap-4 p-6">
          <p className="text-lg font-semibold text-text tabular-nums">
            {en.mistakes.done(correctCount, session.ids.length)}
          </p>
          <Button onClick={() => setSession(null)}>{en.mistakes.back}</Button>
        </Card>
      </div>
    );
  }

  const active = current;
  function check(index: number) {
    if (checked) return;
    setSelected(index);
    setChecked(true);
    if (index === active.correctIndex) {
      setCorrectCount((value) => value + 1);
      change.mutate({ id: active.id, patch: { mastered: true } });
    } else {
      change.mutate({ id: active.id, patch: { wrongAnswer: index } });
    }
  }

  function next() {
    if (!session) return;
    const isLast = session.index === session.ids.length - 1;
    setChecked(false);
    setSelected(null);
    if (isLast) {
      if (user) clearMistakesSession(user.id);
      setDoneTotal(session.ids.length);
    } else {
      setSession({ ...session, index: session.index + 1 });
    }
  }

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-bold text-text tabular-nums">
            {en.mistakes.questionOf(session.index + 1, session.ids.length)}
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              setChecked(false);
              setSelected(null);
              setSession(null);
            }}
          >
            <ArrowLeftIcon className="h-4 w-4" />
            <span>{en.mistakes.back}</span>
          </Button>
        </div>
        <Progress value={session.index + 1} max={session.ids.length} label={en.mistakes.progressLabel} />
      </div>

      <Card className="flex flex-col gap-5 p-5 sm:p-7">
        <h1 className="text-xl font-bold leading-[1.4] text-text sm:text-[1.375rem]">{current.question}</h1>
        <div className="flex flex-col gap-2.5">
          {current.options.map((option, index) => {
            const correct = checked && index === current.correctIndex;
            const wrong = checked && selected === index && index !== current.correctIndex;
            return (
              <button
                type="button"
                key={`${current.id}-${index}`}
                disabled={checked}
                onClick={() => check(index)}
                className={cx(
                  'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-control border px-4 py-3 text-left text-base leading-snug transition-colors disabled:cursor-default',
                  correct
                    ? 'border-success bg-success-soft font-semibold text-text'
                    : wrong
                      ? 'border-danger bg-danger-soft font-semibold text-text'
                      : 'border-line-strong bg-surface text-text hover:bg-surface-2',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="mr-2 font-bold text-muted">{optionLetter(index)}.</span>
                  <span>{option}</span>
                </span>
                {correct ? (
                  <CheckIcon className="h-5 w-5 shrink-0 text-success" />
                ) : wrong ? (
                  <XIcon className="h-5 w-5 shrink-0 text-danger" />
                ) : null}
              </button>
            );
          })}
        </div>
        {checked ? (
          <StatusBanner
            tone={selected === current.correctIndex ? 'success' : 'danger'}
            title={selected === current.correctIndex ? en.mistakes.correct : en.mistakes.wrong}
            text={`${en.mistakes.correctAnswer}: ${current.options[current.correctIndex]}`}
          />
        ) : null}
      </Card>

      {checked ? (
        <div className="flex justify-end">
          <Button onClick={next} className="w-full sm:w-auto">
            <span>{session.index === session.ids.length - 1 ? en.mistakes.finish : en.mistakes.next}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
