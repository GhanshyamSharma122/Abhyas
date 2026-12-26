import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQuiz, submitQuizAttempt } from '../api/quizzes';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  PauseIcon,
  RotateCcwIcon,
  XCircleIcon,
  XIcon,
} from '../components/ui/Icon';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { cx, optionLetter } from '../lib/format';
import { clearQuizSession, createQuizSession, loadQuizSession, saveQuizSession } from '../lib/storage';
import type { QuizSession } from '../lib/storage';
import type { Language, QuizAttemptResult, QuizQuestion } from '../types';

type Result = { result: QuizAttemptResult; questions: QuizQuestion[]; language: Language };

/** /quizzes/:id/play — shuffled quiz session with clear check, review, and retry states. */
export function QuizPlay() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [session, setSession] = useState<QuizSession | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const query = useQuery({ queryKey: ['quiz', id], queryFn: () => getQuiz(id as string), enabled: Boolean(id) });
  const submit = useMutation({
    mutationFn: (answers: { questionId: string; selectedIndex: number | null }[]) =>
      submitQuizAttempt(id as string, answers),
    onSuccess: (attempt) => {
      if (!id || !query.data) return;
      clearQuizSession(user?.id ?? '', id);
      setResult({ result: attempt, questions: query.data.questions, language: query.data.language });
    },
  });

  useEffect(() => {
    if (!query.data || !user || session) return;
    const ids = query.data.questions.map((question) => question.id);
    setSession(loadQuizSession(user.id, query.data.id, ids) ?? createQuizSession(query.data.questions));
  }, [query.data, session, user]);

  useEffect(() => {
    if (session && user && id) saveQuizSession(user.id, id, session);
  }, [id, session, user]);

  if (!id) return <ErrorState text={en.errors.generic} />;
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
  if (query.isPending || !session) {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5" role="status" aria-label={en.common.loading}>
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Card className="flex flex-col gap-4">
          <Skeleton className="h-8 w-4/5" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      </div>
    );
  }

  const quiz = query.data;
  if (quiz.questions.length === 0) return <ErrorState text={en.quizPlay.noQuestions} />;
  if (result) {
    return (
      <QuizResults
        result={result}
        onRetry={() => {
          clearQuizSession(user?.id ?? '', id);
          setResult(null);
          setSession(createQuizSession(quiz.questions));
        }}
        onBack={() => navigate(`/quizzes/${id}`)}
      />
    );
  }

  const question = quiz.questions.find((item) => item.id === session.questionOrder[session.index]);
  if (!question) return <ErrorState text={en.errors.generic} />;
  const currentSession = session;
  const optionOrder = session.optionOrders[session.index];
  const selected = session.answers[session.index];
  const checked = session.checked[session.index];
  const isLast = session.index === session.questionOrder.length - 1;
  const displayedCorrect = optionOrder.findIndex((original) => original === question.correctIndex);
  const update = (next: Partial<QuizSession>) =>
    setSession((current) => (current ? { ...current, ...next } : current));
  const choose = (index: number) => {
    if (!checked) {
      update({
        answers: currentSession.answers.map((answer, i) => (i === currentSession.index ? index : answer)),
      });
    }
  };

  function next() {
    if (!checked) return;
    if (!isLast) {
      update({ index: currentSession.index + 1 });
      return;
    }
    submit.mutate(
      currentSession.questionOrder.map((questionId, position) => ({
        questionId,
        selectedIndex:
          currentSession.answers[position] === null
            ? null
            : currentSession.optionOrders[position][currentSession.answers[position] as number],
      })),
    );
  }

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <p className="text-base font-bold text-text tabular-nums">
              {en.quizPlay.questionOf(session.index + 1, quiz.questions.length)}
            </p>
            <p className="text-sm text-muted">
              {quiz.subject} · <span lang={quiz.language}>{en.languages[quiz.language]}</span>
            </p>
          </div>
          <Button variant="ghost" onClick={() => navigate(`/quizzes/${id}`)}>
            <PauseIcon className="h-4 w-4" />
            <span>{en.quizPlay.pause}</span>
          </Button>
        </div>
        <Progress value={session.index + 1} max={quiz.questions.length} label={en.quizPlay.progressLabel} />
      </div>

      <Card lang={quiz.language} className="flex flex-col gap-5 p-5 sm:p-7">
        <h1 className="text-xl font-bold leading-[1.4] text-text sm:text-[1.375rem]">
          {question.question}
        </h1>
        <div className="flex flex-col gap-2.5">
          {optionOrder.map((originalIndex, displayIndex) => {
            const chosen = selected === displayIndex;
            const correct = checked && displayIndex === displayedCorrect;
            const wrong = checked && chosen && !correct;
            return (
              <button
                type="button"
                key={`${question.id}-${originalIndex}`}
                disabled={checked}
                onClick={() => choose(displayIndex)}
                className={cx(
                  'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-control border px-4 py-3 text-left text-base leading-snug transition-colors disabled:cursor-default',
                  correct
                    ? 'border-success bg-success-soft font-semibold text-text'
                    : wrong
                      ? 'border-danger bg-danger-soft font-semibold text-text'
                      : chosen
                        ? 'border-primary bg-primary-soft font-semibold text-text'
                        : 'border-line-strong bg-surface text-text hover:bg-surface-2',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="mr-2 font-bold text-muted">{optionLetter(displayIndex)}.</span>
                  <span>{question.options[originalIndex]}</span>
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

        {checked && question.explanation ? (
          <StatusBanner
            tone={selected === displayedCorrect ? 'success' : 'neutral'}
            title={question.explanation}
          />
        ) : null}
      </Card>

      {submit.isError ? <StatusBanner tone="danger" title={errorText(submit.error)} /> : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="secondary"
          disabled={session.index === 0}
          onClick={() => update({ index: session.index - 1 })}
          className="w-full sm:w-auto"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.quizPlay.previous}</span>
        </Button>
        {!checked ? (
          <Button
            disabled={selected === null}
            onClick={() =>
              update({ checked: session.checked.map((value, i) => (i === session.index ? true : value)) })
            }
            className="w-full sm:w-auto"
          >
            <span>{en.quizPlay.check}</span>
          </Button>
        ) : (
          <Button loading={submit.isPending} onClick={next} className="w-full sm:w-auto">
            <span>{isLast ? en.quizPlay.finish : en.quizPlay.next}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Button>
        )}
      </div>
    </div>
  );
}

function QuizResults({ result, onRetry, onBack }: { result: Result; onRetry: () => void; onBack: () => void }) {
  const percent = Math.round((result.result.score / Math.max(1, result.result.total)) * 100);
  const byId = useMemo(
    () => new Map(result.questions.map((question) => [question.id, question])),
    [result.questions],
  );
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6">
      <Card className="flex flex-col gap-4 p-6 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.quizPlay.complete}</h1>
          <Badge tone={percent >= 60 ? 'success' : 'accent'} className="text-base font-bold tabular-nums">
            {en.quizPlay.percentage(percent)}
          </Badge>
        </div>
        <p className="text-xl font-bold text-text tabular-nums">
          {en.quizPlay.score(result.result.score, result.result.total)}
        </p>
        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row">
          <Button variant="secondary" onClick={onBack} className="w-full sm:w-auto">
            <ArrowLeftIcon className="h-4 w-4" />
            <span>{en.quizPlay.backToQuiz}</span>
          </Button>
          <Button onClick={onRetry} className="w-full sm:w-auto">
            <RotateCcwIcon className="h-4 w-4" />
            <span>{en.quizPlay.retry}</span>
          </Button>
        </div>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-text">{en.quizPlay.review}</h2>
        <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
          {result.result.answers.map((answer) => {
            const question = byId.get(answer.questionId);
            if (!question) return null;
            return (
              <article key={answer.questionId} lang={result.language} className="flex flex-col gap-2 p-5">
                <p className="text-base font-semibold leading-snug text-text">{question.question}</p>
                <p
                  className={cx(
                    'flex items-start gap-2 text-base font-medium',
                    answer.isCorrect ? 'text-success' : 'text-danger',
                  )}
                >
                  {answer.isCorrect ? (
                    <CheckCircleIcon className="mt-1 h-5 w-5 shrink-0" />
                  ) : (
                    <XCircleIcon className="mt-1 h-5 w-5 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1">
                    {answer.selectedIndex === null
                      ? en.quizPlay.notAnswered
                      : `${en.quizPlay.yourAnswer}: ${question.options[answer.selectedIndex]}`}
                  </span>
                </p>
                {!answer.isCorrect ? (
                  <p className="pl-7 text-sm text-muted">
                    {en.quizPlay.correctAnswer}: <span className="font-medium text-text">{question.options[answer.correctIndex]}</span>
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
