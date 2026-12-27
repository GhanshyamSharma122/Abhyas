import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { errorText } from '../api/http';
import { getToday, reviewTodayItem } from '../api/today';
import { en } from '../i18n/en';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { ArrowRightIcon, CheckIcon, FlameIcon, RotateCcwIcon } from './ui/Icon';
import { toast } from './ui/Toast';

export function TodaysFiveMinutesCard() {
  const qc = useQueryClient();
  const [revealedId, setRevealedId] = useState<string | null>(null);

  const todayQuery = useQuery({
    queryKey: ['today'],
    queryFn: getToday,
  });

  const reviewMutation = useMutation({
    mutationFn: reviewTodayItem,
    onSuccess: (out) => {
      if (out.mastered) {
        toast('Marked mastered!');
      } else if (out.intervalDays) {
        toast(en.today.reviewLater(out.intervalDays));
      }
      setRevealedId(null);
      void qc.invalidateQueries({ queryKey: ['today'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void qc.invalidateQueries({ queryKey: ['mistakes'] });
    },
    onError: (err) => toast(errorText(err)),
  });

  if (todayQuery.isPending || todayQuery.isError || !todayQuery.data) return null;

  const { streakDays, dueItems, nextPathStep } = todayQuery.data;
  if (dueItems.length === 0 && !nextPathStep) return null;

  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-xl font-bold text-text">{en.today.title}</h2>
          <p className="text-sm text-muted">{en.today.subtitle}</p>
        </div>
        <Badge tone="accent" className="tabular-nums">
          <FlameIcon className="h-4 w-4" />
          <span>{en.today.streakLabel(streakDays)}</span>
        </Badge>
      </div>

      {dueItems.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-muted">{en.today.dueMistakes}</h3>
          <ul className="overflow-hidden rounded-control border border-line bg-surface divide-y divide-line">
            {dueItems.map((item) => {
              const isRevealed = revealedId === item.id;
              return (
                <li key={`${item.kind}-${item.id}`} className="flex flex-col gap-3 px-4 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Badge tone={item.kind === 'mistake' ? 'danger' : 'accent'}>
                          {item.kind === 'mistake' ? en.today.kindMistake : en.today.kindMissedPoint}
                        </Badge>
                      </div>
                      <p lang={item.language} className="text-base font-medium text-text">
                        {item.title}
                      </p>
                      {isRevealed && item.detail ? (
                        <p lang={item.language} className="mt-1.5 text-sm text-muted">
                          {item.detail}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isRevealed && item.detail ? (
                      <Button variant="secondary" onClick={() => setRevealedId(item.id)}>
                        {en.setDetail.showAnswer}
                      </Button>
                    ) : null}
                    <Button
                      variant="primary"
                      loading={reviewMutation.isPending && reviewMutation.variables?.id === item.id}
                      onClick={() =>
                        reviewMutation.mutate({ id: item.id, kind: item.kind, remembered: true })
                      }
                    >
                      <CheckIcon className="h-4 w-4" />
                      <span>{en.today.markReviewed}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={reviewMutation.isPending}
                      onClick={() =>
                        reviewMutation.mutate({ id: item.id, kind: item.kind, remembered: false })
                      }
                    >
                      <RotateCcwIcon className="h-4 w-4" />
                      <span>{en.today.reviewAgain}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {nextPathStep ? (
        <div className="flex flex-col gap-2.5 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-muted">{en.today.nextPathStep}</h3>
          <Link
            to={`/paths/${nextPathStep.pathId}?step=${nextPathStep.stepIndex}`}
            className="flex min-h-14 items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-4 py-3 transition-colors hover:border-primary"
          >
            <div className="min-w-0 flex-1">
              <p lang={nextPathStep.language} className="text-sm text-muted">
                {nextPathStep.topic}
              </p>
              <p lang={nextPathStep.language} className="font-semibold text-text">
                {en.learn.stepNumber(nextPathStep.stepIndex + 1)}: {nextPathStep.stepTitle}
              </p>
            </div>
            <ArrowRightIcon className="h-5 w-5 shrink-0 text-primary" />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
