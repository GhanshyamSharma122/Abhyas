import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQnaSet, submitQnaAttempt } from '../api/qnaSets';
import { GradeResult } from '../components/GradeResult';
import { PhotoInput } from '../components/PhotoInput';
import { SpeakButton } from '../components/SpeakButton';
import { VoiceInput } from '../components/VoiceInput';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowRightIcon,
  CameraIcon,
  CheckCircleIcon,
  MicIcon,
  PencilIcon,
  RotateCcwIcon,
} from '../components/ui/Icon';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { Textarea } from '../components/ui/Textarea';
import { en } from '../i18n/en';
import { appendText } from '../lib/format';
import type { InputMode, QnaAttemptResult } from '../types';

function InputModeBadge({ mode }: { mode: InputMode }) {
  if (mode === 'voice') {
    return (
      <Badge tone="primary">
        <MicIcon className="h-3.5 w-3.5" />
        <span>{en.practice.modeVoice}</span>
      </Badge>
    );
  }
  if (mode === 'photo') {
    return (
      <Badge tone="accent">
        <CameraIcon className="h-3.5 w-3.5" />
        <span>{en.practice.modePhoto}</span>
      </Badge>
    );
  }
  return (
    <Badge tone="neutral">
      <PencilIcon className="h-3.5 w-3.5" />
      <span>{en.practice.modeTyped}</span>
    </Badge>
  );
}

/**
 * Focused answer-and-result screen (/qna/:id/practice) for typed, voice, and
 * handwriting photo answers graded against key points.
 */
export function QnaPractice() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('typed');
  const [grade, setGrade] = useState<QnaAttemptResult | null>(null);
  const [attemptNumber, setAttemptNumber] = useState(0);
  const [scores, setScores] = useState<number[]>([]);

  const query = useQuery({
    queryKey: ['qnaSet', id],
    queryFn: () => getQnaSet(id as string),
    enabled: Boolean(id),
  });

  const submit = useMutation({
    mutationFn: () =>
      submitQnaAttempt(id as string, {
        questionId: query.data?.questions[index].id as string,
        userAnswer: answer.trim(),
        inputMode,
      }),
    onSuccess: (result) => {
      setGrade(result);
      setAttemptNumber((n) => n + 1);
      if (result.score !== null) {
        setScores((items) => [...items, result.score as number]);
      }
      void qc.invalidateQueries({ queryKey: ['attempts', id] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });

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
  if (query.isPending) {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5" role="status" aria-label={en.common.loading}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-12 w-36" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Card className="flex flex-col gap-5">
          <Skeleton className="h-8 w-4/5" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      </div>
    );
  }

  const set = query.data;
  if (set.questions.length === 0) {
    return (
      <ErrorState
        text={en.practice.emptyQuestions}
        action={
          <Button variant="secondary" onClick={() => navigate(`/qna/${id}`)}>
            {en.practice.backToSet}
          </Button>
        }
      />
    );
  }

  const complete = index >= set.questions.length;
  if (complete) {
    const average = scores.length
      ? (scores.reduce((total, score) => total + score, 0) / scores.length)
          .toFixed(1)
          .replace(/\.0$/, '')
      : '—';
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-6 pt-2">
        <Card className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircleIcon className="h-6 w-6" />
          </span>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
              {en.practice.complete}
            </h1>
            <p className="text-lg text-text tabular-nums">
              {en.practice.average(average, scores.length)}
            </p>
          </div>
          <Button onClick={() => navigate(`/qna/${id}`)} className="mt-2">
            <span>{en.practice.backToSet}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Button>
        </Card>
      </div>
    );
  }

  const question = set.questions[index];
  const isLast = index === set.questions.length - 1;

  function append(value: string, mode: InputMode) {
    setAnswer((current) => appendText(current, value));
    setInputMode(mode);
  }

  function resetForNext() {
    submit.reset();
    setAnswer('');
    setInputMode('typed');
    setGrade(null);
    setIndex((value) => value + 1);
  }

  function handleRetry() {
    submit.reset();
    setAnswer('');
    setInputMode('typed');
    setGrade(null);
  }

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5">
      {/* Slim progress header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col">
            <p className="text-base font-bold text-text tabular-nums">
              {en.practice.questionOf(index + 1, set.questions.length)}
            </p>
            <p className="text-sm text-muted">
              {set.subject} · <span lang={set.language}>{en.languages[set.language]}</span>
            </p>
          </div>
          <SpeakButton
            text={question.question}
            language={set.language}
            label={en.practice.readQuestion}
          />
        </div>
        <Progress
          value={index + 1}
          max={set.questions.length}
          label={en.practice.progressLabel}
        />
      </div>

      {/* Desk answer sheet */}
      <Card className="flex flex-col gap-5 p-4 sm:gap-6 sm:p-7">
        <h1
          lang={set.language}
          className="text-xl font-bold leading-[1.4] text-text sm:text-[1.375rem]"
        >
          {question.question}
        </h1>

        {grade ? (
          <GradeResult
            key={`${question.id}:${attemptNumber}`}
            result={grade}
            question={question}
            language={set.language}
            aiGenerated={set.sourceType === 'topic'}
            canReveal
          />
        ) : (
          <div className="flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text">{en.practice.answerLabel}</span>
                {answer.trim() ? <InputModeBadge mode={inputMode} /> : null}
              </div>
              <Textarea
                aria-label={en.practice.answerLabel}
                lang={set.language}
                placeholder={en.practice.placeholder}
                rows={4}
                className="min-h-[120px] sm:min-h-[180px]"
                value={answer}
                disabled={submit.isPending}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setInputMode('typed');
                }}
              />
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-start sm:gap-3">
              <VoiceInput
                language={set.language}
                onTranscript={(text) => append(text, 'voice')}
              />
              <PhotoInput
                language={set.language}
                onText={(text) => append(text, 'photo')}
              />
            </div>

            {submit.isPending ? (
              <StatusBanner
                tone="primary"
                loading
                title={en.practice.grading}
                text={en.practice.gradingHint}
              />
            ) : null}

            {submit.isError ? (
              <StatusBanner
                tone="danger"
                title={errorText(submit.error)}
                text={en.errors.answerSafe}
              />
            ) : null}

            <Button
              loading={submit.isPending}
              disabled={!answer.trim()}
              onClick={() => submit.mutate()}
              className="w-full"
            >
              <span>{submit.isPending ? en.practice.grading : en.practice.submit}</span>
            </Button>
          </div>
        )}
      </Card>

      {grade ? (
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="secondary" onClick={handleRetry} className="w-full sm:w-auto">
            <RotateCcwIcon className="h-4 w-4" />
            <span>{en.practice.tryAgain}</span>
          </Button>
          <Button onClick={resetForNext} className="w-full sm:w-auto">
            <span>{isLast ? en.practice.seeSummary : en.practice.next}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
