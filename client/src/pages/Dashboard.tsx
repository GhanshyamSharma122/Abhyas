import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/http';
import { listQnaSets } from '../api/qnaSets';
import { listQuizzes } from '../api/quizzes';
import { loadSamples } from '../api/samples';
import { getStats } from '../api/stats';
import { SetCard } from '../components/SetCard';
import { TodaysFiveMinutesCard } from '../components/TodaysFiveMinutesCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircleIcon,
  FileTextIcon,
  FlameIcon,
  ListChecksIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { Tabs } from '../components/ui/Tabs';
import type { TabItem } from '../components/ui/Tabs';
import { toast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { cx, formatDate, formatPercent, formatScoreOutOfTen } from '../lib/format';
import type { ListParams, ListResult, SetSummary } from '../types';

type LibraryTab = 'quizzes' | 'qnaSets';

const LIBRARY_TABS: readonly TabItem<LibraryTab>[] = [
  { value: 'quizzes', label: en.dashboard.tabQuizzes },
  { value: 'qnaSets', label: en.dashboard.tabQnaSets },
];

const SEARCH_DEBOUNCE_MS = 300;
const LIST_LIMIT = 50;

function groupBySubject(items: SetSummary[]): { subject: string; items: SetSummary[] }[] {
  const groups: { subject: string; items: SetSummary[] }[] = [];
  const bySubject = new Map<string, SetSummary[]>();
  for (const item of items) {
    let list = bySubject.get(item.subject);
    if (!list) {
      list = [];
      bySubject.set(item.subject, list);
      groups.push({ subject: item.subject, items: list });
    }
    list.push(item);
  }
  return groups;
}

type LibraryQuery = {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data: ListResult<SetSummary> | undefined;
  refetch: () => unknown;
};

function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label={en.common.loading}>
      <Skeleton className="h-6 w-36" />
      <div className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
        <div className="flex flex-col gap-2 px-5 py-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex flex-col gap-2 px-5 py-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label={en.common.loading}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-12 w-36" />
      </div>
      <div className="grid grid-cols-2 overflow-hidden rounded-card border border-line bg-surface lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex flex-col gap-2 border-b border-r border-line p-4 sm:p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
      <LibrarySkeleton />
    </div>
  );
}

function LibraryPanel({
  panelId,
  labelledBy,
  hidden,
  kind,
  search,
  onClearSearch,
  query,
  samplesLoading,
  onLoadSamples,
}: {
  panelId: string;
  labelledBy: string;
  hidden: boolean;
  kind: LibraryTab;
  search: string;
  onClearSearch: () => void;
  query: LibraryQuery;
  samplesLoading: boolean;
  onLoadSamples: () => void;
}) {
  let body: ReactNode;
  if (query.isPending) {
    body = <LibrarySkeleton />;
  } else if (query.isError) {
    body = (
      <ErrorState
        text={errorText(query.error)}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  } else {
    const items = query.data?.data ?? [];
    if (items.length === 0) {
      body = search.trim() ? (
        <EmptyState
          icon={<SearchIcon className="h-6 w-6" />}
          title={en.dashboard.noResultsTitle}
          text={en.dashboard.noResultsText}
          action={
            <Button variant="secondary" onClick={onClearSearch}>
              <XIcon className="h-4 w-4" />
              <span>{en.common.clearSearch}</span>
            </Button>
          }
        />
      ) : (
        <EmptyState
          title={en.dashboard.nothingTitle}
          text={en.dashboard.nothingText}
          action={
            <Button variant="secondary" loading={samplesLoading} onClick={onLoadSamples}>
              {en.dashboard.trySampleSets}
            </Button>
          }
        />
      );
    } else {
      const groups = groupBySubject(items);
      const basePath = kind === 'quizzes' ? '/quizzes' : '/qna';
      body = (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.subject} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-3 px-0.5">
                <h2 className="text-lg font-semibold text-text">{group.subject}</h2>
                <span className="text-sm text-muted tabular-nums">
                  {group.items.length}
                </span>
              </div>
              <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
                {group.items.map((item) => (
                  <SetCard key={item.id} item={item} to={`${basePath}/${item.id}`} />
                ))}
              </div>
            </section>
          ))}
        </div>
      );
    }
  }

  return (
    <div id={panelId} role="tabpanel" aria-labelledby={labelledBy} className={hidden ? 'hidden' : 'flex flex-col gap-4'}>
      {body}
    </div>
  );
}

/**
 * Home (/):
 * - First visit (no sets): warm welcome + single prominent Starter Sheet offering
 *   sample sets in one tap, without empty stat zeroes.
 * - Returning user: study summary at the top, primary explain action underneath,
 *   searchable subject ledger, weak subjects bar list, and recent activity.
 */
export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<LibraryTab>('quizzes');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [explainStarting, setExplainStarting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const statsQuery = useQuery({ queryKey: ['stats'], queryFn: getStats });

  const searchTerm = debouncedSearch.trim();
  const quizParams: ListParams = { page: 1, limit: LIST_LIMIT, search: searchTerm || undefined };
  const qnaParams: ListParams = { page: 1, limit: LIST_LIMIT, search: searchTerm || undefined };

  const stats = statsQuery.data;
  const libraryEmpty = stats ? stats.quizCount === 0 && stats.qnaSetCount === 0 : false;

  const quizzesQuery = useQuery({
    queryKey: ['quizzes', quizParams],
    queryFn: () => listQuizzes(quizParams),
    enabled: Boolean(stats) && !libraryEmpty && tab === 'quizzes',
    placeholderData: keepPreviousData,
  });
  const qnaSetsQuery = useQuery({
    queryKey: ['qnaSets', qnaParams],
    queryFn: () => listQnaSets(qnaParams),
    enabled: Boolean(stats) && !libraryEmpty && tab === 'qnaSets',
    placeholderData: keepPreviousData,
  });

  const samples = useMutation({
    mutationFn: loadSamples,
    onSuccess: (out) => {
      toast(out.created > 0 ? en.settings.samplesAdded : en.settings.samplesAlready);
      void qc.invalidateQueries({ queryKey: ['quizzes'] });
      void qc.invalidateQueries({ queryKey: ['qnaSets'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (err) => {
      toast(errorText(err));
    },
  });

  async function startExplainFlow() {
    if (explainStarting) return;
    setExplainStarting(true);
    try {
      let sets = (await listQnaSets({ page: 1, limit: 50 })).data;
      if (sets.length === 0) {
        await loadSamples();
        void qc.invalidateQueries({ queryKey: ['quizzes'] });
        void qc.invalidateQueries({ queryKey: ['qnaSets'] });
        void qc.invalidateQueries({ queryKey: ['stats'] });
        sets = (await listQnaSets({ page: 1, limit: 50 })).data;
      }
      const preferredLanguage = user?.settings?.language;
      const target = sets.find((item) => item.language === preferredLanguage) ?? sets[0];
      if (!target) {
        toast(en.errors.generic);
        return;
      }
      navigate(`/qna/${target.id}/practice`);
    } catch (err) {
      toast(errorText(err));
    } finally {
      setExplainStarting(false);
    }
  }

  if (statsQuery.isPending) {
    return <DashboardSkeleton />;
  }

  if (statsQuery.isError || !stats) {
    return (
      <ErrorState
        text={errorText(statsQuery.error)}
        onRetry={() => {
          void statsQuery.refetch();
        }}
      />
    );
  }

  if (libraryEmpty) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6 pt-2 sm:pt-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{en.dashboard.welcome(user?.name ?? '')}</p>
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.app.tagline}</h1>
        </header>

        <Card className="flex flex-col gap-4 border-primary/40 p-5 sm:p-6">
          <div className="flex flex-col gap-2.5">
            <Button
              loading={explainStarting}
              onClick={() => {
                void startExplainFlow();
              }}
              className="w-full sm:w-auto sm:self-start sm:px-6"
            >
              <span>{explainStarting ? en.dashboard.explainCtaOpening : en.dashboard.explainCta}</span>
              {!explainStarting ? <ArrowRightIcon className="h-5 w-5" /> : null}
            </Button>
            <p className="max-w-[60ch] text-sm leading-relaxed text-muted">{en.dashboard.explainCtaHint}</p>
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text">{en.dashboard.samplesTitle}</p>
              <p className="text-sm leading-relaxed text-muted">{en.dashboard.samplesText}</p>
            </div>
            <Button
              variant="secondary"
              loading={samples.isPending}
              onClick={() => samples.mutate()}
              className="w-full shrink-0 sm:w-auto"
            >
              <span>{en.dashboard.trySampleSets}</span>
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-text">{en.learn.cardTitle}</h2>
            <p className="text-sm leading-relaxed text-muted">{en.learn.cardHint}</p>
          </div>
          <Button
            variant="secondary"
            onClick={() => navigate('/learn')}
            className="w-full shrink-0 sm:w-auto"
          >
            <BookOpenIcon className="h-5 w-5 text-primary" />
            <span>{en.learn.openLearn}</span>
          </Button>
        </Card>

        <Card className="flex flex-col gap-3 p-5 sm:p-6">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-base font-bold text-text">{en.dashboard.makeOwnTitle}</h2>
            <p className="text-sm text-muted">{en.dashboard.makeOwnText}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => navigate('/quizzes/new')}>
              <ListChecksIcon className="h-5 w-5 text-primary" />
              <span>{en.dashboard.newQuiz}</span>
            </Button>
            <Button variant="secondary" onClick={() => navigate('/qna/new')}>
              <FileTextIcon className="h-5 w-5 text-accent" />
              <span>{en.dashboard.newQnaSet}</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Unified ruled Study Summary Band (replaces 4 identical stat boxes) */}
      <section
        aria-label="Study summary"
        className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1 border-b border-r border-line p-4 sm:p-5 lg:border-b-0">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted">
              <FlameIcon className="h-4 w-4 text-accent" />
              <span>{en.dashboard.streak}</span>
            </span>
            <p className="text-2xl font-bold text-text tabular-nums">
              {en.dashboard.days(stats.streakDays)}
            </p>
          </div>

          <div className="flex flex-col gap-1 border-b border-line p-4 sm:p-5 lg:border-b-0 lg:border-r">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted">
              <AlertCircleIcon className={cx('h-4 w-4', stats.openMistakes > 0 ? 'text-danger' : 'text-muted')} />
              <span>{en.dashboard.openMistakes}</span>
            </span>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-bold text-text tabular-nums">{stats.openMistakes}</p>
              {stats.openMistakes > 0 ? (
                <Link
                  to="/mistakes"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  <span>{en.dashboard.practiseNow}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-1 border-r border-line p-4 sm:p-5">
            <span className="text-sm font-medium text-muted">{en.dashboard.quizAverage}</span>
            <p className="text-2xl font-bold text-text tabular-nums">
              {formatPercent(stats.avgQuizPercent)}
            </p>
          </div>

          <div className="flex flex-col gap-1 p-4 sm:p-5">
            <span className="text-sm font-medium text-muted">{en.dashboard.qnaAverage}</span>
            <p className="text-2xl font-bold text-text tabular-nums">
              {formatScoreOutOfTen(stats.avgQnaScore)}
            </p>
          </div>
        </div>
      </section>

      {/* One-sentence promise and one primary action */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold text-primary">{en.dashboard.hi(user?.name ?? '')}</p>
          <h1 className="max-w-[48ch] text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {en.app.tagline}
          </h1>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-start">
            <Button
              loading={explainStarting}
              onClick={() => {
                void startExplainFlow();
              }}
              className="w-full sm:w-auto sm:px-6"
            >
              <span>{explainStarting ? en.dashboard.explainCtaOpening : en.dashboard.explainCta}</span>
              {!explainStarting ? <ArrowRightIcon className="h-5 w-5" /> : null}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={createOpen}
              className="w-full sm:w-auto"
            >
              <PlusIcon className="h-5 w-5" />
              <span>{en.dashboard.createSet}</span>
            </Button>
          </div>
          <p className="max-w-[60ch] text-sm leading-relaxed text-muted">{en.dashboard.explainCtaHint}</p>
        </div>
      </section>

      {/* Today's 5 minutes spaced review */}
      <TodaysFiveMinutesCard />

      {/* Library section */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <Tabs
            items={LIBRARY_TABS}
            value={tab}
            onChange={setTab}
            label={en.dashboard.tabsLabel}
            idBase="dashboard"
            className="w-full sm:w-auto sm:min-w-72"
          />
          <div className="relative w-full sm:max-w-xs">
            <Input
              type="search"
              label={en.dashboard.searchLabel}
              placeholder={en.dashboard.searchPlaceholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <LibraryPanel
          panelId="dashboard-panel-quizzes"
          labelledBy="dashboard-tab-quizzes"
          hidden={tab !== 'quizzes'}
          kind="quizzes"
          search={searchTerm}
          onClearSearch={() => {
            setSearch('');
            setDebouncedSearch('');
          }}
          query={quizzesQuery}
          samplesLoading={samples.isPending}
          onLoadSamples={() => samples.mutate()}
        />
        <LibraryPanel
          panelId="dashboard-panel-qnaSets"
          labelledBy="dashboard-tab-qnaSets"
          hidden={tab !== 'qnaSets'}
          kind="qnaSets"
          search={searchTerm}
          onClearSearch={() => {
            setSearch('');
            setDebouncedSearch('');
          }}
          query={qnaSetsQuery}
          samplesLoading={samples.isPending}
          onLoadSamples={() => samples.mutate()}
        />
      </section>

      {/* Insights band: Weak subjects + Recent activity */}
      <div className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-text">{en.dashboard.weakSubjects}</h2>
          {stats.weakSubjects.length === 0 ? (
            <div className="flex flex-1 items-center gap-3 rounded-card border border-line bg-surface px-4 py-5 text-base text-muted">
              <CheckCircleIcon className="h-5 w-5 shrink-0 text-success" />
              <p>{en.dashboard.weakSubjectsEmpty}</p>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
              {stats.weakSubjects.map((item) => {
                const width = Math.max(4, Math.min(100, Math.round(item.percent)));
                return (
                  <li key={item.subject} className="flex flex-col gap-2 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 font-semibold text-text">{item.subject}</span>
                      <span className="shrink-0 font-bold text-danger tabular-nums">
                        {formatPercent(item.percent)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                      <div className="h-full rounded-full bg-danger" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-text">{en.dashboard.recentActivity}</h2>
          {stats.recent.length === 0 ? (
            <p className="text-base text-muted">{en.dashboard.recentEmpty}</p>
          ) : (
            <ul className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
              {stats.recent.map((item, index) => (
                <li
                  key={`${item.type}-${item.createdAt}-${index}`}
                  className="flex items-start justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-text">{item.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                      <Badge tone={item.type === 'quiz' ? 'primary' : 'accent'}>
                        {item.type === 'quiz'
                          ? en.dashboard.activityTypeQuiz
                          : en.dashboard.activityTypeQna}
                      </Badge>
                      <span>{formatDate(item.createdAt)}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-base font-bold text-text tabular-nums">
                    {item.scoreLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={en.nav.createTitle}>
        <div className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
          <Link
            to="/quizzes/new"
            onClick={() => setCreateOpen(false)}
            className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 text-text transition-colors hover:bg-surface-2"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
                <ListChecksIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-text">{en.nav.newQuiz}</span>
                <span className="block text-sm text-muted">{en.nav.newQuizHint}</span>
              </span>
            </span>
            <ArrowRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          <Link
            to="/qna/new"
            onClick={() => setCreateOpen(false)}
            className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 text-text transition-colors hover:bg-surface-2"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                <FileTextIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-text">{en.nav.newQnaSet}</span>
                <span className="block text-sm text-muted">{en.nav.newQnaSetHint}</span>
              </span>
            </span>
            <ArrowRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        </div>
      </Modal>
    </div>
  );
}
