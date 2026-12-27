import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { errorText } from '../api/http';
import {
  deletePath,
  getPath,
  openPathStep,
  submitPathStepExplain,
  submitPathStepQuiz,
} from '../api/paths';
import { PhotoInput } from '../components/PhotoInput';
import { SpeakButton } from '../components/SpeakButton';
import { TranslateBlock } from '../components/TranslateBlock';
import { VoiceInput } from '../components/VoiceInput';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  InfoIcon,
  RotateCcwIcon,
  TrashIcon,
  XCircleIcon,
  XIcon,
} from '../components/ui/Icon';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { Textarea } from '../components/ui/Textarea';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import { appendText, cx, isTtsSupported, optionLetter } from '../lib/format';
import type {
  InputMode,
  PathExplainResult,
  PathLevel,
  PathQuizResult,
  PathStep,
} from '../types';

function levelText(level: PathLevel): string {
  if (level === 'some') return en.learn.levelSome;
  if (level === 'advanced') return en.learn.levelAdvanced;
  return en.learn.levelNew;
}

export function LearningPathPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeIndex, setActiveIndex] = useState<number | null>(() => {
    const raw = searchParams.get('step');
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 ? n : null;
  });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [quizChoices, setQuizChoices] = useState<Array<number | null>>([null, null, null]);
  const [quizResult, setQuizResult] = useState<PathQuizResult | null>(null);
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('typed');
  const [explainResult, setExplainResult] = useState<PathExplainResult | null>(null);

  const autoOpenedRef = useRef<number | null>(null);
  const pathQuery = useQuery({
    queryKey: ['path', id],
    queryFn: () => getPath(id as string),
    enabled: Boolean(id),
  });

  const openStepMutation = useMutation({
    mutationFn: (stepIndex: number) => openPathStep(id as string, stepIndex),
    onSuccess: (out) => {
      qc.setQueryData(['path', id], out.path);
      void qc.invalidateQueries({ queryKey: ['paths'] });
    },
  });

  const quizMutation = useMutation({
    mutationFn: ({ stepIndex, answers }: { stepIndex: number; answers: number[] }) =>
      submitPathStepQuiz(id as string, stepIndex, answers),
    onSuccess: (out) => {
      setQuizResult(out);
      void qc.invalidateQueries({ queryKey: ['path', id] });
      void qc.invalidateQueries({ queryKey: ['paths'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const explainMutation = useMutation({
    mutationFn: ({ stepIndex }: { stepIndex: number }) =>
      submitPathStepExplain(id as string, stepIndex, {
        userAnswer: answer.trim(),
        inputMode,
      }),
    onSuccess: (out) => {
      setExplainResult(out);
      void qc.invalidateQueries({ queryKey: ['path', id] });
      void qc.invalidateQueries({ queryKey: ['paths'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePath(id as string),
    onSuccess: () => {
      toast(en.learn.deleted);
      void qc.invalidateQueries({ queryKey: ['paths'] });
      navigate('/');
    },
    onError: (err) => toast(errorText(err)),
  });

  const path = pathQuery.data;
  const activeStep: PathStep | undefined =
    path && activeIndex !== null ? path.steps.find((s) => s.index === activeIndex) : undefined;

  useEffect(() => {
    if (!activeStep || activeStep.generated) return;
    if (autoOpenedRef.current === activeStep.index) return;
    autoOpenedRef.current = activeStep.index;
    openStepMutation.mutate(activeStep.index);
  }, [activeStep, openStepMutation]);

  function resetStepState() {
    setQuizChoices([null, null, null]);
    setQuizResult(null);
    setAnswer('');
    setInputMode('typed');
    setExplainResult(null);
    quizMutation.reset();
    explainMutation.reset();
  }

  function handleOpenStep(stepIndex: number) {
    resetStepState();
    autoOpenedRef.current = stepIndex;
    setActiveIndex(stepIndex);
    setSearchParams({ step: String(stepIndex) });
    const step = pathQuery.data?.steps.find((s) => s.index === stepIndex);
    if (!step?.generated) {
      openStepMutation.mutate(stepIndex);
    }
  }

  function handleBackToPath() {
    resetStepState();
    autoOpenedRef.current = null;
    setActiveIndex(null);
    setSearchParams({});
  }

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (pathQuery.isError) {
    return (
      <ErrorState
        text={errorText(pathQuery.error)}
        onRetry={() => {
          void pathQuery.refetch();
        }}
      />
    );
  }
  if (pathQuery.isPending || !pathQuery.data || !path) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-5" role="status" aria-label={en.common.loading}>
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  const completedCount = path.steps.filter((s) => s.completed).length;

  if (activeStep && !activeStep.generated && !openStepMutation.isError) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-5">
        <Button variant="ghost" onClick={handleBackToPath} className="self-start">
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.learn.backToPath}</span>
        </Button>
        <StatusBanner tone="primary" loading title={en.learn.stepLoading} text={`${activeStep.title} · ${en.learn.stepLoadingHint}`} />
        <Skeleton className="h-56 w-full rounded-card" />
      </div>
    );
  }

  if (activeStep && !activeStep.generated && openStepMutation.isError) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-5">
        <Button variant="ghost" onClick={handleBackToPath} className="self-start">
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.learn.backToPath}</span>
        </Button>
        <ErrorState
          text={errorText(openStepMutation.error)}
          onRetry={() => openStepMutation.mutate(activeStep.index)}
        />
      </div>
    );
  }

  // Active step lesson view
  if (activeStep && activeStep.generated) {
    const isListenTap = activeStep.mode === 'listen_tap';
    const nextStep = path.steps.find((s) => s.index === activeStep.index + 1);
    const allQuizAnswered = quizChoices.every((c) => c !== null);
    const ttsAvailable = isTtsSupported(path.language);
    const lessonSpeech = `${activeStep.lesson} ${activeStep.example}`.trim();

    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={handleBackToPath}>
            <ArrowLeftIcon className="h-4 w-4" />
            <span>{en.learn.backToPath}</span>
          </Button>
          <Badge tone={activeStep.completed ? 'success' : 'neutral'}>
            {activeStep.completed ? (
              <>
                <CheckCircleIcon className="h-4 w-4" />
                <span>{en.learn.stepDone}</span>
              </>
            ) : (
              en.learn.stepNumber(activeStep.index + 1)
            )}
          </Badge>
        </div>

        <div className="flex flex-col gap-2">
          <h1 lang={path.language} className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {activeStep.title}
          </h1>
          {activeStep.goal ? (
            <p lang={path.language} className="text-base text-muted">
              {activeStep.goal}
            </p>
          ) : null}
        </div>

        {path.fastChanging ? (
          <StatusBanner tone="accent" title={en.learn.outOfDateNotice} />
        ) : null}

        {/* Lesson + Example */}
        <Card className="flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-text">{en.learn.lessonHeading}</h2>
            <SpeakButton
              text={lessonSpeech}
              language={path.language}
              label={en.learn.listenLesson}
            />
          </div>

          <p
            lang={path.language}
            className="whitespace-pre-wrap text-base leading-[1.7] text-text"
          >
            {activeStep.lesson}
          </p>

          <div className="rounded-control border border-line bg-surface-2 p-4">
            <p className="mb-1 text-sm font-semibold text-muted">{en.learn.exampleHeading}</p>
            <p lang={path.language} className="text-base leading-relaxed text-text">
              {activeStep.example}
            </p>
          </div>

          <TranslateBlock
            text={`${activeStep.lesson}\n\n${en.learn.exampleHeading}: ${activeStep.example}`}
            sourceLanguage={path.language}
          />

          <p className="flex items-start gap-1.5 text-sm text-muted">
            <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{en.learn.aiNotice}</span>
          </p>
        </Card>

        {/* Quick Check (3 MCQs or Listen-and-Tap) */}
        <Card className="flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold text-text">
              {isListenTap ? en.learn.listenTapHeading : en.learn.quizHeading}
            </h2>
            {isListenTap ? (
              <p className="text-sm text-muted">{en.learn.listenTapPrompt}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-6">
            {activeStep.mcqs.map((q, qi) => {
              const chosen = quizChoices[qi];
              const checked = quizResult?.results[qi];
              return (
                <fieldset key={qi} className="flex flex-col gap-3 border-b border-line pb-5 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <legend lang={path.language} className="text-base font-semibold text-text">
                      {qi + 1}. {q.question}
                    </legend>
                    {isListenTap && q.spokenText ? (
                      ttsAvailable ? (
                        <SpeakButton
                          text={q.spokenText}
                          language={path.language}
                          label={en.learn.playSound}
                        />
                      ) : (
                        <Badge tone="accent">{q.spokenText}</Badge>
                      )
                    ) : null}
                  </div>

                  <div className={cx('grid gap-2.5', isListenTap ? 'grid-cols-2' : 'grid-cols-1')}>
                    {q.options.map((opt, oi) => {
                      const isSelected = chosen === oi;
                      const isRight = checked && oi === checked.correctIndex;
                      const isWrong = checked && isSelected && !checked.isCorrect;
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={Boolean(quizResult)}
                          onClick={() => {
                            setQuizChoices((prev) => {
                              const next = [...prev];
                              next[qi] = oi;
                              return next;
                            });
                          }}
                          className={cx(
                            'flex min-h-12 cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-left text-base transition-colors',
                            isRight
                              ? 'border-success bg-success-soft font-semibold text-text'
                              : isWrong
                                ? 'border-danger bg-danger-soft font-semibold text-text'
                                : isSelected
                                  ? 'border-primary bg-primary-soft font-semibold text-text'
                                  : 'border-line-strong bg-surface text-text hover:bg-surface-2',
                            quizResult && 'cursor-default',
                          )}
                        >
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-sm font-bold">
                            {optionLetter(oi)}
                          </span>
                          <span lang={path.language} className="min-w-0 flex-1">
                            {opt}
                          </span>
                          {isRight ? <CheckIcon className="h-5 w-5 shrink-0 text-success" /> : null}
                          {isWrong ? <XIcon className="h-5 w-5 shrink-0 text-danger" /> : null}
                        </button>
                      );
                    })}
                  </div>

                  {checked && checked.explanation ? (
                    <p lang={path.language} className="text-sm text-muted">
                      {checked.explanation}
                    </p>
                  ) : null}
                </fieldset>
              );
            })}
          </div>

          {quizMutation.isError ? (
            <StatusBanner tone="danger" title={errorText(quizMutation.error)} />
          ) : null}

          {!quizResult ? (
            <Button
              loading={quizMutation.isPending}
              disabled={!allQuizAnswered}
              onClick={() =>
                quizMutation.mutate({
                  stepIndex: activeStep.index,
                  answers: quizChoices as number[],
                })
              }
              className="w-full sm:w-auto sm:self-start"
            >
              {en.learn.checkQuiz}
            </Button>
          ) : (
            <div className="flex flex-col gap-3">
              {isListenTap ? (
                <StatusBanner
                  tone={quizResult.passed ? 'success' : 'accent'}
                  title={
                    quizResult.passed
                      ? en.learn.passedListenTitle(quizResult.score, quizResult.total)
                      : en.learn.retryListenTitle(quizResult.score, quizResult.total)
                  }
                />
              ) : (
                <StatusBanner
                  tone="primary"
                  title={en.learn.quizScore(quizResult.score, quizResult.total)}
                />
              )}
              {isListenTap && !quizResult.passed ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuizChoices([null, null, null]);
                    setQuizResult(null);
                    quizMutation.reset();
                  }}
                  className="self-start"
                >
                  <RotateCcwIcon className="h-4 w-4" />
                  <span>{en.common.tryAgain}</span>
                </Button>
              ) : null}
            </div>
          )}
        </Card>

        {/* Explain it back (standard mode only) */}
        {!isListenTap ? (
          <Card className="flex flex-col gap-5 p-5 sm:p-7">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-bold text-text">{en.learn.explainHeading}</h2>
              <p lang={path.language} className="text-base text-muted">
                {activeStep.explainPrompt}
              </p>
            </div>

            {explainResult ? (
              <div className="flex flex-col gap-4">
                <StatusBanner
                  tone={explainResult.passed ? 'success' : 'accent'}
                  title={
                    explainResult.passed && explainResult.score !== null
                      ? en.learn.passedTitle(explainResult.score)
                      : en.learn.retryTitle(explainResult.score)
                  }
                />
                {explainResult.score !== null ? (
                  <p className="text-sm text-muted">{en.grade.checkedBy}</p>
                ) : null}

                {explainResult.covered.length > 0 ? (
                  <section className="rounded-control border border-success/30 bg-success-soft p-4">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-success">
                      <CheckCircleIcon className="h-5 w-5" />
                      <span>{en.grade.covered}</span>
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-base text-text">
                      {explainResult.covered.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-success" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {explainResult.missing.length > 0 ? (
                  <section className="rounded-control border border-danger/30 bg-danger-soft p-4">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-danger">
                      <XCircleIcon className="h-5 w-5" />
                      <span>{en.grade.missing}</span>
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-base text-text">
                      {explainResult.missing.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <XIcon className="mt-1 h-4 w-4 shrink-0 text-danger" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {explainResult.feedback ? (
                  <div className="flex flex-col gap-3">
                    <p lang={path.language} className="whitespace-pre-wrap text-base leading-relaxed text-text">
                      {explainResult.feedback}
                    </p>
                    <SpeakButton
                      text={explainResult.feedback}
                      language={path.language}
                      label={en.grade.listenToFeedback}
                    />
                    <TranslateBlock text={explainResult.feedback} sourceLanguage={path.language} />
                  </div>
                ) : null}

                {!explainResult.passed ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setExplainResult(null);
                      explainMutation.reset();
                    }}
                    className="self-start"
                  >
                    <RotateCcwIcon className="h-4 w-4" />
                    <span>{en.common.tryAgain}</span>
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <Textarea
                  aria-label={en.learn.explainHeading}
                  lang={path.language}
                  placeholder={en.learn.explainPlaceholder}
                  rows={4}
                  value={answer}
                  disabled={explainMutation.isPending}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    setInputMode('typed');
                  }}
                />
                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-start sm:gap-3">
                  <VoiceInput
                    language={path.language}
                    onTranscript={(text) => {
                      setAnswer((curr) => appendText(curr, text));
                      setInputMode('voice');
                    }}
                  />
                  <PhotoInput
                    language={path.language}
                    onText={(text) => {
                      setAnswer((curr) => appendText(curr, text));
                      setInputMode('photo');
                    }}
                  />
                </div>

                {explainMutation.isPending ? (
                  <StatusBanner tone="primary" loading title={en.learn.explainGrading} text={en.learn.explainGradingHint} />
                ) : null}
                {explainMutation.isError ? (
                  <StatusBanner tone="danger" title={errorText(explainMutation.error)} text={en.errors.answerSafe} />
                ) : null}

                <Button
                  loading={explainMutation.isPending}
                  disabled={!answer.trim()}
                  onClick={() => explainMutation.mutate({ stepIndex: activeStep.index })}
                  className="w-full sm:w-auto sm:self-start"
                >
                  {en.learn.explainSubmit}
                </Button>
              </div>
            )}
          </Card>
        ) : null}

        {/* Footer navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" onClick={handleBackToPath}>
            <ArrowLeftIcon className="h-4 w-4" />
            <span>{en.learn.backToPath}</span>
          </Button>
          {activeStep.completed && nextStep ? (
            <Button onClick={() => handleOpenStep(nextStep.index)}>
              <span>{en.learn.nextStepBtn}</span>
              <ArrowRightIcon className="h-5 w-5" />
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  // Path overview view
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center gap-2 rounded-control px-2 text-base font-medium text-muted hover:text-text"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.learn.backHome}</span>
        </Link>
        <Button variant="ghost" className="!text-danger" onClick={() => setDeleteOpen(true)}>
          <TrashIcon className="h-4 w-4" />
          <span>{en.common.delete}</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">{levelText(path.level)}</Badge>
          <Badge tone="primary">{en.languages[path.language]}</Badge>
          {path.mode === 'listen_tap' ? <Badge tone="accent">{en.learn.listenTapBadge}</Badge> : null}
        </div>
        <h1 lang={path.language} className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
          {path.topic}
        </h1>
        <p className="text-sm text-muted tabular-nums">
          {en.learn.stepsProgress(completedCount, path.steps.length)}
        </p>
        <Progress value={completedCount} max={Math.max(1, path.steps.length)} label={en.learn.savedPaths} />
      </div>

      {path.fastChanging ? (
        <StatusBanner tone="accent" title={en.learn.outOfDateNotice} />
      ) : null}

      {completedCount === path.steps.length && path.steps.length > 0 ? (
        <StatusBanner tone="success" title={en.learn.pathCompleteTitle} />
      ) : null}

      <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
        {path.steps.map((step) => (
          <div
            key={step.index}
            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-muted tabular-nums">
                  {en.learn.stepNumber(step.index + 1)}
                </span>
                {step.completed ? (
                  <Badge tone="success">
                    <CheckIcon className="h-3.5 w-3.5" />
                    <span>{en.learn.stepDone}</span>
                  </Badge>
                ) : null}
                {step.lastScore !== null ? (
                  <Badge tone="neutral" className="tabular-nums">
                    {step.lastScore} / 10
                  </Badge>
                ) : null}
              </div>
              <h2 lang={path.language} className="mt-1 text-lg font-semibold text-text">
                {step.title}
              </h2>
              {step.goal ? (
                <p lang={path.language} className="mt-0.5 text-sm text-muted">
                  {step.goal}
                </p>
              ) : null}
            </div>
            <Button
              variant={step.completed ? 'secondary' : 'primary'}
              onClick={() => handleOpenStep(step.index)}
              className="w-full shrink-0 sm:w-auto"
            >
              <span>{en.learn.stepOpen}</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <p className="flex items-start gap-1.5 text-sm text-muted">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{en.learn.aiNotice}</span>
      </p>

      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        title={en.common.delete}
        text={en.learn.deleteConfirm}
        confirmLabel={en.common.delete}
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
