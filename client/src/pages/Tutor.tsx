import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import {
  answerTutorSession,
  commandTutorSession,
  getTutorSession,
  resumeTutorSession,
} from '../api/tutor';
import type { TutorCommand } from '../api/tutor';
import { PhotoInput } from '../components/PhotoInput';
import { SpeakButton } from '../components/SpeakButton';
import { VoiceInput } from '../components/VoiceInput';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  InfoIcon,
} from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { Progress } from '../components/ui/Progress';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { Textarea } from '../components/ui/Textarea';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import { appendText, cx } from '../lib/format';
import {
  TUTOR_STAGES,
  tutorCanResume,
  tutorCanSubmit,
  tutorPhaseLabel,
  tutorStageStatus,
} from '../lib/tutor';
import type { InputMode } from '../types';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy copy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

function commandLabel(command: TutorCommand): string {
  if (command === 'harder') return en.tutor.harder;
  if (command === 'easier') return en.tutor.easier;
  return en.tutor.justTellMe;
}

/** /tutor/:id — Socratic tutor screen (diagnostic, learning, final test). */
export function TutorPage() {
  const { id } = useParams<{ id: string }>();
  if (!id) {
    return (
      <div className="mx-auto max-w-[760px]">
        <ErrorState text={en.errors.generic} />
      </div>
    );
  }
  return <TutorSessionView key={id} id={id} />;
}

function TutorSessionView({ id }: { id: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const progressId = useId();
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('typed');
  const [lastAttempt, setLastAttempt] = useState<{ answer: string; inputMode: InputMode } | null>(null);
  const [showProgress, setShowProgress] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeState, setResumeState] = useState('');

  const sessionQuery = useQuery({
    queryKey: ['tutor', id],
    queryFn: () => getTutorSession(id),
  });

  const answerMutation = useMutation({
    mutationFn: (attempt: { answer: string; inputMode: InputMode }) =>
      answerTutorSession(id, { answer: attempt.answer.trim(), inputMode: attempt.inputMode }),
    onSuccess: (out) => {
      qc.setQueryData(['tutor', id], out);
      void qc.invalidateQueries({ queryKey: ['tutorSessions'] });
      setAnswer('');
      setInputMode('typed');
      setLastAttempt(null);
    },
  });

  const commandMutation = useMutation({
    mutationFn: (command: TutorCommand) => commandTutorSession(id, command),
    onSuccess: (out, command) => {
      qc.setQueryData(['tutor', id], out);
      void qc.invalidateQueries({ queryKey: ['tutorSessions'] });
      setAnswer('');
      setInputMode('typed');
      setLastAttempt(null);
      toast(en.tutor.commandSent(commandLabel(command)));
    },
  });

  const resumeMutation = useMutation({
    mutationFn: (state: string) => resumeTutorSession(state),
    onSuccess: (out) => {
      void qc.invalidateQueries({ queryKey: ['tutorSessions'] });
      setResumeOpen(false);
      setResumeState('');
      navigate(`/tutor/${out.id}`);
    },
  });

  if (sessionQuery.isPending) {
    return (
      <div
        className="mx-auto flex max-w-[760px] flex-col gap-5"
        role="status"
        aria-label={en.common.loading}
      >
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-12 w-full rounded-card" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (sessionQuery.isError || !sessionQuery.data) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-5">
        <Link
          to="/learn"
          className="inline-flex min-h-12 items-center gap-2 self-start rounded-control px-2 text-base font-medium text-muted hover:text-text"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.tutor.backToLearn}</span>
        </Link>
        <ErrorState
          text={errorText(sessionQuery.error)}
          onRetry={() => {
            void sessionQuery.refetch();
          }}
        />
      </div>
    );
  }

  const session = sessionQuery.data;
  const completed = session.phase === 'complete';
  const busy = answerMutation.isPending || commandMutation.isPending;
  const levelUps = session.levelUps ?? [];

  function runAnswer(attempt: { answer: string; inputMode: InputMode }) {
    commandMutation.reset();
    setLastAttempt(attempt);
    answerMutation.mutate(attempt);
  }

  function runCommand(command: TutorCommand) {
    answerMutation.reset();
    commandMutation.mutate(command);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tutorCanSubmit(answer, busy)) return;
    runAnswer({ answer, inputMode });
  }

  function retryAnswer() {
    if (!lastAttempt || answerMutation.isPending) return;
    answerMutation.mutate(lastAttempt);
  }

  function handleSaveState() {
    void copyToClipboard(session.state).then((copied) => {
      toast(copied ? en.tutor.savedState : en.tutor.copyFailed);
    });
  }

  function openResume() {
    resumeMutation.reset();
    setResumeOpen(true);
  }

  function closeResume() {
    if (resumeMutation.isPending) return;
    setResumeOpen(false);
  }

  function submitResume() {
    if (!tutorCanResume(resumeState, resumeMutation.isPending)) return;
    resumeMutation.mutate(resumeState.trim());
  }

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/learn"
          className="inline-flex min-h-12 items-center gap-2 rounded-control px-2 text-base font-medium text-muted hover:text-text"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{en.tutor.backToLearn}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handleSaveState}>
            {en.tutor.saveState}
          </Button>
          <Button variant="secondary" onClick={openResume}>
            {en.tutor.resume}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{en.languages[session.language]}</Badge>
          <Badge tone={completed ? 'success' : 'neutral'}>{tutorPhaseLabel(session.phase)}</Badge>
        </div>
        <h1
          lang={session.language}
          className="break-words text-2xl font-bold tracking-tight text-text sm:text-3xl"
        >
          {session.topic}
        </h1>
      </div>

      <ol aria-label={en.tutor.stageLabel} className="flex flex-wrap items-center gap-2">
        {TUTOR_STAGES.map((stage, index) => {
          const status = tutorStageStatus(session.phase, stage);
          const label =
            stage === 'diagnostic'
              ? en.tutor.stages.diagnostic
              : stage === 'learning'
                ? en.tutor.stages.learning
                : completed
                  ? en.tutor.stages.finalTestCompleted
                  : en.tutor.stages.finalTest;
          return (
            <li
              key={stage}
              aria-current={status === 'current' ? 'step' : undefined}
              className={cx(
                'inline-flex min-h-10 min-w-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold',
                status === 'done'
                  ? 'border-success/30 bg-success-soft text-success'
                  : status === 'current'
                    ? 'border-primary/35 bg-primary-soft text-primary'
                    : 'border-line bg-surface text-muted',
              )}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold tabular-nums"
              >
                {status === 'done' ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="min-w-0 break-words">{label}</span>
            </li>
          );
        })}
      </ol>

      {levelUps.length > 0 ? (
        <StatusBanner
          tone="success"
          title={en.tutor.levelUpHeading}
          text={
            <ul className="flex flex-col gap-1">
              {levelUps.map((up) => (
                <li key={up.name} lang={session.language} className="break-words">
                  {en.tutor.levelUp(up.name, up.from, up.to)}
                </li>
              ))}
            </ul>
          }
        />
      ) : null}

      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-lg font-bold text-text">{en.tutor.skillMapHeading}</h2>
            <p className="text-sm font-semibold text-muted tabular-nums">
              {en.tutor.overall(session.overallPercent)}
            </p>
            <p className="break-words text-base text-text">
              {session.focus ? en.tutor.focus(session.focus) : en.tutor.noFocus}
            </p>
          </div>
          <Button
            variant="secondary"
            aria-expanded={showProgress}
            aria-controls={progressId}
            onClick={() => setShowProgress((open) => !open)}
          >
            {showProgress ? en.tutor.hideProgress : en.tutor.showProgress}
          </Button>
        </div>

        <ul className="flex flex-col gap-4">
          {session.skills.map((skill) => {
            const isFocus = skill.name === session.focus;
            return (
              <li key={skill.name} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span
                    lang={session.language}
                    className="flex min-w-0 flex-wrap items-center gap-2 break-words text-base font-medium text-text"
                  >
                    <span className="min-w-0 break-words">{skill.name}</span>
                    {isFocus ? <Badge tone="accent">{en.tutor.focusBadge}</Badge> : null}
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">
                    {en.tutor.level(skill.level)}
                  </span>
                </div>
                <Progress
                  value={skill.level}
                  max={5}
                  label={en.tutor.skillProgressLabel(skill.name, skill.level)}
                />
              </li>
            );
          })}
        </ul>

        <div
          id={progressId}
          hidden={!showProgress}
          className="flex flex-col gap-2 rounded-control border border-line bg-surface-2 p-4 text-sm text-text"
        >
          <h3 className="font-semibold">{en.tutor.progressLegendTitle}</h3>
          <ul className="grid gap-1 sm:grid-cols-2">
            {en.tutor.levelLegend.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-muted">{en.tutor.levelRule}</p>
          {session.phase === 'diagnostic' ? (
            <p className="text-muted">{en.tutor.diagnosticNote(session.diagnosticAnswers)}</p>
          ) : null}
          {session.phase === 'final_test' ? (
            <p className="text-muted">{en.tutor.finalTestNote(session.finalTestAnswers)}</p>
          ) : null}
        </div>
      </Card>

      {completed ? (
        <Card className="flex flex-col gap-4 p-5 sm:p-6">
          <StatusBanner
            tone="success"
            title={en.tutor.completedTitle}
            text={en.tutor.completedText}
          />
          <div className="flex flex-col gap-2.5">
            <h2 className="text-lg font-bold text-text">{en.tutor.finalMessageHeading}</h2>
            <p
              lang={session.language}
              className="whitespace-pre-wrap break-words text-base leading-relaxed text-text"
            >
              {session.currentQuestion}
            </p>
            <SpeakButton
              text={session.currentQuestion}
              language={session.language}
              label={en.tutor.listen}
            />
          </div>
          {session.weakAreas.length > 0 ? (
            <section className="flex flex-col gap-2 rounded-control border border-line bg-surface-2 p-4">
              <h3 className="text-base font-semibold text-text">{en.tutor.weakAreasHeading}</h3>
              <ul className="flex flex-col gap-2">
                {session.weakAreas.map((area) => (
                  <li
                    key={area.name}
                    className="flex flex-wrap items-center justify-between gap-2 text-base"
                  >
                    <span lang={session.language} className="min-w-0 break-words text-text">
                      {area.name}
                    </span>
                    <span className="shrink-0 font-semibold text-muted tabular-nums">
                      {en.tutor.level(area.level)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <Button onClick={() => navigate('/learn')} className="w-full sm:w-auto sm:self-start">
            <span>{en.tutor.askAnother}</span>
            <ArrowRightIcon className="h-4 w-4" />
          </Button>
        </Card>
      ) : (
        <Card className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-text">{en.tutor.questionHeading}</h2>
              <SpeakButton
                text={session.currentQuestion}
                language={session.language}
                label={en.tutor.listen}
              />
            </div>
            <p
              lang={session.language}
              className="whitespace-pre-wrap break-words text-lg leading-relaxed text-text"
            >
              {session.currentQuestion}
            </p>
          </div>

          {session.pendingPrompted ? (
            <StatusBanner tone="accent" title={en.tutor.promptedNext} />
          ) : null}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Textarea
              label={en.tutor.answerLabel}
              placeholder={en.tutor.answerPlaceholder}
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setInputMode('typed');
              }}
              rows={4}
              disabled={busy}
            />
            <p className="text-sm text-muted">
              {en.tutor.inputModeLabel}: {en.tutor.inputModes[inputMode]}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
              <VoiceInput
                language={session.language}
                onTranscript={(text) => {
                  setAnswer((current) => appendText(current, text));
                  setInputMode('voice');
                }}
              />
              <PhotoInput
                language={session.language}
                onText={(text) => {
                  setAnswer((current) => appendText(current, text));
                  setInputMode('photo');
                }}
              />
            </div>

            {answerMutation.isPending ? (
              <StatusBanner
                tone="primary"
                loading
                title={en.tutor.checking}
                text={en.tutor.checkingHint}
              />
            ) : null}

            {answerMutation.isError ? (
              <StatusBanner
                tone="danger"
                title={errorText(answerMutation.error)}
                text={en.errors.answerSafe}
                action={
                  lastAttempt ? (
                    <Button
                      variant="secondary"
                      onClick={retryAnswer}
                      disabled={answerMutation.isPending}
                    >
                      {en.common.tryAgain}
                    </Button>
                  ) : undefined
                }
              />
            ) : null}

            <Button
              type="submit"
              loading={answerMutation.isPending}
              disabled={!tutorCanSubmit(answer, busy)}
              className="w-full sm:w-auto sm:self-start"
            >
              {en.tutor.checkAnswer}
            </Button>
          </form>

          <div className="flex flex-col gap-2.5 border-t border-line pt-4">
            <p className="text-sm font-semibold text-muted">{en.tutor.commandsLabel}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => runCommand('harder')}
              >
                {en.tutor.harder}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => runCommand('easier')}
              >
                {en.tutor.easier}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => runCommand('just_tell_me')}
              >
                {en.tutor.justTellMe}
              </Button>
            </div>
            {commandMutation.isPending ? (
              <StatusBanner tone="primary" loading title={en.tutor.commandSending} />
            ) : null}
            {commandMutation.isError ? (
              <StatusBanner
                tone="danger"
                title={errorText(commandMutation.error)}
                action={
                  commandMutation.variables ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        const command = commandMutation.variables;
                        if (command) runCommand(command);
                      }}
                      disabled={commandMutation.isPending}
                    >
                      {en.common.tryAgain}
                    </Button>
                  ) : undefined
                }
              />
            ) : null}
          </div>
        </Card>
      )}

      <p className="flex items-start gap-1.5 text-sm text-muted">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{en.learn.aiNotice}</span>
      </p>

      <Modal
        open={resumeOpen}
        onClose={closeResume}
        title={en.tutor.resumeTitle}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeResume} disabled={resumeMutation.isPending}>
              {en.common.cancel}
            </Button>
            <Button
              loading={resumeMutation.isPending}
              disabled={!tutorCanResume(resumeState, resumeMutation.isPending)}
              onClick={submitResume}
            >
              {resumeMutation.isPending ? en.tutor.resumeBusy : en.tutor.resumeSubmit}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">{en.tutor.resumeHint}</p>
          <Textarea
            aria-label={en.tutor.resumeTitle}
            placeholder={en.tutor.resumePlaceholder}
            rows={6}
            value={resumeState}
            onChange={(e) => setResumeState(e.target.value)}
            disabled={resumeMutation.isPending}
          />
          {resumeMutation.isError ? (
            <StatusBanner tone="danger" title={errorText(resumeMutation.error)} />
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
