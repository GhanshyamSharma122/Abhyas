import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/http';
import { createPath, listPaths } from '../api/paths';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import type { Language, PathLevel } from '../types';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { ArrowRightIcon, CheckCircleIcon } from './ui/Icon';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { StatusBanner } from './ui/StatusBanner';

const LANGUAGE_CODES = Object.keys(en.languages) as Language[];

export function LearnAnythingCard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<PathLevel>('new');
  const [language, setLanguage] = useState<Language>(user?.settings?.language ?? 'en-IN');

  const pathsQuery = useQuery({ queryKey: ['paths'], queryFn: listPaths });

  const create = useMutation({
    mutationFn: () => createPath({ topic: topic.trim(), level, language }),
    onSuccess: (created) => {
      setTopic('');
      void qc.invalidateQueries({ queryKey: ['paths'] });
      navigate(`/paths/${created.id}`);
    },
  });

  const paths = pathsQuery.data ?? [];

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold text-text">{en.learn.cardTitle}</h2>
          <p className="text-sm text-muted">{en.learn.cardHint}</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (topic.trim().length < 2) return;
            create.mutate();
          }}
          className="grid gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-6">
            <Input
              label={en.learn.topicLabel}
              placeholder={en.learn.topicPlaceholder}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              disabled={create.isPending}
              required
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              label={en.learn.levelLabel}
              value={level}
              onChange={(e) => setLevel(e.target.value as PathLevel)}
              disabled={create.isPending}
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
              onChange={(e) => setLanguage(e.target.value as Language)}
              disabled={create.isPending}
            >
              {LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {en.languages[code]}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-12">
            <Button
              type="submit"
              loading={create.isPending}
              disabled={topic.trim().length < 2}
              className="w-full sm:w-auto"
            >
              <span>{create.isPending ? en.learn.creatingPath : en.learn.createPath}</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Button>
          </div>
        </form>

        {create.isError ? <StatusBanner tone="danger" title={errorText(create.error)} /> : null}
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
    </section>
  );
}
