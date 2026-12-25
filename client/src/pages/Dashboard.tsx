import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorText } from '../api/http';
import { listQnaSets } from '../api/qnaSets';
import { listQuizzes } from '../api/quizzes';
import { loadSamples } from '../api/samples';
import { getStats } from '../api/stats';
import { SetCard } from '../components/SetCard';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { Tabs } from '../components/ui/Tabs';
import type { TabItem } from '../components/ui/Tabs';
import { toast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { formatDate, formatPercent, formatScoreOutOfTen } from '../lib/format';
import type { ListParams, ListResult, SetSummary } from '../types';

type LibraryTab = 'quizzes' | 'qnaSets';

const LIBRARY_TABS: readonly TabItem<LibraryTab>[] = [
  { value: 'quizzes', label: en.dashboard.tabQuizzes },
  { value: 'qnaSets', label: en.dashboard.tabQnaSets },
];

const SEARCH_DEBOUNCE_MS = 300;
const LIST_LIMIT = 50;

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-bold text-text">{value}</p>
    </Card>
  );
}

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

function LibraryPanel({
  panelId,
  labelledBy,
  hidden,
  kind,
  search,
  query,
  samplesLoading,
  onLoadSamples,
}: {
  panelId: string;
  labelledBy: string;
  hidden: boolean;
  kind: LibraryTab;
  search: string;
  query: LibraryQuery;
  samplesLoading: boolean;
  onLoadSamples: () => void;
}) {
  let body: ReactNode;
  if (query.isPending) {
    body = (
      <div className="flex justify-center py-10">
        <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
      </div>
    );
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
        <EmptyState title={en.dashboard.noResultsTitle} text={en.dashboard.noResultsText} />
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
            <section key={group.subject} className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-text">{group.subject}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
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

/** Plan §19: / — greeting, four stat cards, actions, library tabs with search, weak subjects and recent activity. */
export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<LibraryTab>('quizzes');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const statsQuery = useQuery({ queryKey: ['stats'], queryFn: getStats });

  const searchTerm = debouncedSearch.trim();
  const quizParams: ListParams = { page: 1, limit: LIST_LIMIT, search: searchTerm || undefined };
  const qnaParams: ListParams = { page: 1, limit: LIST_LIMIT, search: searchTerm || undefined };

  const quizzesQuery = useQuery({
    queryKey: ['quizzes', quizParams],
    queryFn: () => listQuizzes(quizParams),
    enabled: tab === 'quizzes',
    placeholderData: keepPreviousData,
  });
  const qnaSetsQuery = useQuery({
    queryKey: ['qnaSets', qnaParams],
    queryFn: () => listQnaSets(qnaParams),
    enabled: tab === 'qnaSets',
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

  if (statsQuery.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (statsQuery.isError) {
    return (
      <ErrorState
        text={errorText(statsQuery.error)}
        onRetry={() => {
          void statsQuery.refetch();
        }}
      />
    );
  }

  const stats = statsQuery.data;
  const libraryEmpty = stats.quizCount === 0 && stats.qnaSetCount === 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-text">{en.dashboard.hi(user?.name ?? '')}</h1>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={en.dashboard.streak} value={en.dashboard.days(stats.streakDays)} />
        <StatCard label={en.dashboard.openMistakes} value={String(stats.openMistakes)} />
        <StatCard label={en.dashboard.quizAverage} value={formatPercent(stats.avgQuizPercent)} />
        <StatCard label={en.dashboard.qnaAverage} value={formatScoreOutOfTen(stats.avgQnaScore)} />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigate('/quizzes/new')}>{en.dashboard.newQuiz}</Button>
        <Button variant="secondary" onClick={() => navigate('/qna/new')}>
          {en.dashboard.newQnaSet}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/mistakes')}>
          {en.dashboard.practiseMistakes}
        </Button>
        {libraryEmpty ? (
          <Button
            variant="secondary"
            loading={samples.isPending}
            onClick={() => samples.mutate()}
          >
            {en.dashboard.trySampleSets}
          </Button>
        ) : null}
      </div>

      {libraryEmpty ? (
        <EmptyState title={en.dashboard.nothingTitle} text={en.dashboard.nothingText} />
      ) : (
        <section className="flex flex-col gap-4">
          <Tabs
            items={LIBRARY_TABS}
            value={tab}
            onChange={setTab}
            label={en.dashboard.tabsLabel}
            idBase="dashboard"
          />
          <Input
            type="search"
            label={en.dashboard.searchLabel}
            placeholder={en.dashboard.searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            containerClassName="max-w-md"
          />
          <LibraryPanel
            panelId="dashboard-panel-quizzes"
            labelledBy="dashboard-tab-quizzes"
            hidden={tab !== 'quizzes'}
            kind="quizzes"
            search={searchTerm}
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
            query={qnaSetsQuery}
            samplesLoading={samples.isPending}
            onLoadSamples={() => samples.mutate()}
          />
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-text">{en.dashboard.weakSubjects}</h2>
          {stats.weakSubjects.length === 0 ? (
            <p className="text-sm text-muted">{en.common.none}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm text-text">
              {stats.weakSubjects.map((item) => (
                <li key={item.subject} className="flex items-center justify-between gap-3">
                  <span>{item.subject}</span>
                  <span className="font-semibold text-danger">{formatPercent(item.percent)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-text">{en.dashboard.recentActivity}</h2>
          {stats.recent.length === 0 ? (
            <p className="text-sm text-muted">{en.common.none}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm text-text">
              {stats.recent.map((item, index) => (
                <li key={`${item.type}-${item.createdAt}-${index}`} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="text-muted">{formatDate(item.createdAt)}</span>
                  </span>
                  <span className="shrink-0 font-semibold">{item.scoreLabel}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
