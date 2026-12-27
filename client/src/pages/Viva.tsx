import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQnaSet, gradeFollowUp, requestFollowUp, submitQnaAttempt } from '../api/qnaSets';
import { GradeResult } from '../components/GradeResult';
import { SpeakButton } from '../components/SpeakButton';
import { VoiceInput } from '../components/VoiceInput';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  MessageSquareIcon,
  PlayIcon,
} from '../components/ui/Icon';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { Textarea } from '../components/ui/Textarea';
import { en } from '../i18n/en';
import { appendText } from '../lib/format';
import type { FollowUpGradeResult, InputMode, QnaAttemptResult } from '../types';

type Phase = 'intro' | 'answer' | 'followup' | 'done';

/** /viva/:id — oral-style Q&A practice with one follow-up for a missing point. */
export function Viva() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [mode, setMode] = useState<InputMode>('typed');
  const [grade, setGrade] = useState<QnaAttemptResult | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [followGrade, setFollowGrade] = useState<FollowUpGradeResult | null>(null);
  const [scores, setScores] = useState<number[]>([]);

  const query = useQuery({ queryKey: ['qnaSet', id], queryFn: () => getQnaSet(id as string), enabled: Boolean(id) });

  const follow = useMutation({
    mutationFn: (missedPoint: string) =>
      requestFollowUp(id as string, {
        questionId: query.data?.questions[index].id as string,
        missedPoint,
      }),
    onSuccess: (result) => {
      setFollowUp(result.question);
      setAnswer('');
      setMode('typed');
      setPhase('followup');
    },
  });

  const submit = useMutation({
    mutationFn: () =>
      submitQnaAttempt(id as string, {
        questionId: query.data?.questions[index].id as string,
        userAnswer: answer.trim(),
        inputMode: mode,
      }),
    onSuccess: (result) => {
      setGrade(result);
      if (result.score !== null) setScores((items) => [...items, result.score as number]);
      if (result.missing.length) follow.mutate(result.missing[0]);
      else setPhase('answer');
    },
  });

  const gradeFollow = useMutation({
    mutationFn: () =>
      gradeFollowUp(id as string, {
        followUp,
        missedPoint: grade?.missing[0] ?? '',
        userAnswer: answer.trim(),
      }),
    onSuccess: (result) => setFollowGrade(result),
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
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }
  const set = query.data;
  if (!set.questions.length) return <ErrorState text={en.viva.emptyQuestions} />;

  if (phase === 'done') {
    const average = scores.length
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1).replace(/\.0$/, '')
      : '—';
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5">
        <Card className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircleIcon className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold text-text">{en.viva.complete}</h1>
          <p className="text-lg text-text tabular-nums">{en.practice.average(average, scores.length)}</p>
          <Button onClick={() => navigate(`/qna/${id}`)}>{en.viva.backToSet}</Button>
        </Card>
      </div>
    );
  }

  const question = set.questions[index];

  function append(value: string, nextMode: InputMode) {
    setAnswer((current) => appendText(current, value));
    setMode(nextMode);
  }

  function next() {
    if (index >= set.questions.length - 1) setPhase('done');
    else {
      setIndex((value) => value + 1);
      setAnswer('');
      setMode('typed');
      setGrade(null);
      setFollowUp('');
      setFollowGrade(null);
      setPhase('answer');
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!answer.trim()) return;
    if (phase === 'followup') gradeFollow.mutate();
    else submit.mutate();
  }

  if (phase === 'intro') {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-5 pt-2">
        <Card className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <MessageSquareIcon className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.viva.start}</h1>
          <p className="max-w-[60ch] text-base leading-relaxed text-muted">{en.viva.intro}</p>
          <Button onClick={() => setPhase('answer')} className="w-full sm:w-auto sm:px-6">
            <PlayIcon className="h-4 w-4" />
            <span>{en.viva.start}</span>
          </Button>
        </Card>
      </div>
    );
  }

  const err = submit.error ?? follow.error ?? gradeFollow.error;
  const canAdvance = Boolean(
    (grade && !follow.isPending && !follow.isError && (!grade.missing.length || followUp)) || followGrade,
  );

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base font-bold text-text tabular-nums">
            {en.viva.questionOf(index + 1, set.questions.length)}
          </p>
          <SpeakButton
            text={phase === 'followup' ? followUp : question.question}
            language={set.language}
            label={phase === 'followup' ? en.viva.readFollowUp : en.viva.readQuestion}
          />
        </div>
        <Progress value={index + 1} max={set.questions.length} label={en.viva.progressLabel} />
      </div>

      <Card lang={set.language} className="flex flex-col gap-5 p-5 sm:p-7">
        {phase === 'followup' ? (
          <p className="text-sm font-semibold text-accent">{en.viva.followUpTitle}</p>
        ) : null}
        <h1 className="text-xl font-bold leading-[1.4] text-text sm:text-[1.375rem]">
          {phase === 'followup' ? followUp : question.question}
        </h1>

        {grade && phase !== 'followup' ? (
          <GradeResult
            result={grade}
            question={question}
            language={set.language}
            aiGenerated={set.sourceType === 'topic'}
            canReveal={!follow.isPending}
          />
        ) : null}

        {follow.isPending ? <StatusBanner tone="primary" loading title={en.viva.preparingFollowUp} /> : null}

        {phase === 'followup' ? (
          followGrade ? (
            <StatusBanner
              tone={followGrade.covered ? 'success' : 'danger'}
              title={followGrade.covered ? en.viva.followUpCovered : en.viva.followUpNotCovered}
              text={followGrade.feedback}
            />
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Textarea
                label={en.viva.answerLabel}
                lang={set.language}
                placeholder={en.viva.placeholder}
                rows={5}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
              />
              <VoiceInput language={set.language} onTranscript={(text) => append(text, 'voice')} />
              <Button type="submit" loading={gradeFollow.isPending} disabled={!answer.trim()} className="w-full">
                {gradeFollow.isPending ? en.viva.grading : en.viva.submit}
              </Button>
            </form>
          )
        ) : !grade ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Textarea
              label={en.viva.answerLabel}
              lang={set.language}
              placeholder={en.viva.placeholder}
              rows={5}
              value={answer}
              onChange={(event) => {
                setAnswer(event.target.value);
                setMode('typed');
              }}
            />
            <VoiceInput language={set.language} onTranscript={(text) => append(text, 'voice')} />
            <Button
              type="submit"
              loading={submit.isPending || follow.isPending}
              disabled={!answer.trim()}
              className="w-full"
            >
              {submit.isPending ? en.viva.grading : en.viva.submit}
            </Button>
          </form>
        ) : null}

        {submit.isPending || gradeFollow.isPending ? (
          <StatusBanner tone="primary" loading title={en.viva.grading} />
        ) : null}

        {err ? <StatusBanner tone="danger" title={errorText(err)} /> : null}
      </Card>

      {canAdvance ? (
        <div className="flex justify-end">
          <Button
            variant={phase === 'followup' && !followGrade ? 'secondary' : 'primary'}
            onClick={next}
            className="w-full sm:w-auto"
          >
            <span>{en.viva.nextQuestion}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
