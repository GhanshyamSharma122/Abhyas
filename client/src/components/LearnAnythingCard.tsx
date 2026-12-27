import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/http';
import { createPath, listPaths } from '../api/paths';
import { createTutorSession, listTutorSessions } from '../api/tutor';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { tutorPhaseLabel } from '../lib/tutor';
import type { Language, PathLevel } from '../types';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { ArrowRightIcon, CheckCircleIcon, InfoIcon } from './ui/Icon';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { StatusBanner } from './ui/StatusBanner';

const LANGUAGE_CODES = Object.keys(en.languages) as Language[];

export function LearnAnythingCard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const infoId = useId();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<PathLevel>('new');
  const [language, setLanguage] = useState<Language>(user?.settings?.language ?? 'en-IN');
  const [socratic, setSocratic] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const pathsQuery = useQuery({ queryKey: ['paths'], queryFn: listPaths });
  const tutorSessionsQuery = useQuery({ queryKey: ['tutorSessions'], queryFn: listTutorSessions });

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [infoOpen]);

  const create = useMutation({
    mutationFn: () => createPath({ topic: topic.trim(), level, language }),
    onSuccess: (created) => {
      setTopic('');
      void qc.invalidateQueries({ queryKey: ['paths'] });
      navigate(`/paths/${created.id}`);
    },
  });

  const createTutor = useMutation({
    mutationFn: () => createTutorSession({ topic: topic.trim(), level, language }),
    onSuccess: (created) => {
      setTopic('');
      void qc.invalidateQueries({ queryKey: ['tutorSessions'] });
      navigate(`/tutor/${created.id}`);
    },
  });

  const paths = pathsQuery.data ?? [];
  const tutorSessions = tutorSessionsQuery.data ?? [];
  const busy = create.isPending || createTutor.isPending;
  const error = socratic ? createTutor.error : create.error;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || topic.trim().length < 2) return;
    if (socratic) createTutor.mutate();
    else create.mutate();
  }

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold text-text">{en.learn.cardTitle}</h2>
          <p className="text-sm text-muted">{en.learn.cardHint}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-6">
            <Input
              label={en.learn.topicLabel}
              placeholder={en.learn.topicPlaceholder}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              disabled={busy}
              required
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              label={en.learn.levelLabel}
              value={level}
              onChange={(e) => setLevel(e.target.value as PathLevel)}
              disabled={busy}
            >
              <option value="new">{en.learn.levelNew}</option>
              <option value="some">{en.learn.levelSome}</option>
              <option value="advanced">{en.learn.levelAdvanced}</option>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select
              label={en.learn.languageLabel}
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as Language);
              }}
              disabled={busy}
            >
              {LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {en.languages[code]}
                </option>
              ))}
            </Select>
          </div>

          <div className="sm:col-span-12 flex flex-wrap items-center gap-1">
            <label className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 text-base font-medium text-text">
              <input
                type="checkbox"
                checked={socratic}
                onChange={(e) => {
                  setSocratic(e.target.checked);
                  create.reset();
                  createTutor.reset();
                }}
                disabled={busy}
                className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--primary)]"
              />
              <span>{en.learn.socraticMode}</span>
            </label>
            <button
              type="button"
              aria-label={en.learn.socraticInfoLabel}
              aria-expanded={infoOpen}
              aria-controls={infoId}
              onClick={() => setInfoOpen((open) => !open)}
              className="inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <InfoIcon className="h-5 w-5" />
            </button>
          </div>

          <div
            id={infoId}
            role="note"
            hidden={!infoOpen}
            className="sm:col-span-12 rounded-control border border-line bg-surface-2 px-4 py-3 text-sm leading-relaxed text-text"
          >
            {en.learn.socraticInfo}
          </div>

          <div className="sm:col-span-12">
            <Button
              type="submit"
              loading={busy}
              disabled={busy || topic.trim().length < 2}
              className="w-full sm:w-auto"
            >
              <span>
                {busy
                  ? socratic
                    ? en.learn.creatingTutor
                    : en.learn.creatingPath
                  : socratic
                    ? en.learn.startTutor
                    : en.learn.createPath}
              </span>
              <ArrowRightIcon className="h-4 w-4" />
            </Button>
          </div>
        </form>

        {error ? <StatusBanner tone="danger" title={errorText(error)} /> : null}
      </Card>

      {paths.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-lg font-semibold text-text">{en.learn.savedPaths}</h3>
          <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
            {paths.map((p) => (
              <Link
                key={p.id}
                to={`/paths/${p.id}`}
                className="flex min-h-16 items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span lang={p.language} className="font-semibold text-text">
                      {p.topic}
                    </span>
                    <Badge tone="primary">{en.languages[p.language]}</Badge>
                    {p.mode === 'listen_tap' ? <Badge tone="accent">{en.learn.listenTapBadge}</Badge> : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted tabular-nums">
                    <span>{en.learn.stepsProgress(p.completedCount, p.stepCount)}</span>
                    {p.nextStepTitle ? (
                      <span>· {en.learn.nextStep(p.nextStepTitle)}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircleIcon className="h-4 w-4" />
                        {en.learn.allDone}
                      </span>
                    )}
                  </p>
                </div>
                <ArrowRightIcon className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {tutorSessions.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-lg font-semibold text-text">{en.learn.savedTutorSessions}</h3>
          <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
            {tutorSessions.map((session) => (
              <Link
                key={session.id}
                to={`/tutor/${session.id}`}
                className="flex min-h-16 items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span lang={session.language} className="font-semibold text-text">
                      {session.topic}
                    </span>
                    <Badge tone={session.completed ? 'success' : 'primary'}>
                      {tutorPhaseLabel(session.phase)}
                    </Badge>
                    <Badge tone="neutral">{en.languages[session.language]}</Badge>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted tabular-nums">
                    <span>{en.tutor.overall(session.overallPercent)}</span>
                    {session.focus ? <span>· {en.tutor.focus(session.focus)}</span> : null}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
                  <span>{en.learn.resumeTutor}</span>
                  <ArrowRightIcon className="h-5 w-5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
