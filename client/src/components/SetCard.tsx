import { Link } from 'react-router';
import { en } from '../i18n/en';
import { formatDate } from '../lib/format';
import type { SetSummary } from '../types';
import { Badge } from './ui/Badge';
import { ArrowRightIcon } from './ui/Icon';

export type SetCardProps = {
  item: SetSummary;
  /** Detail page of the set, for example /quizzes/<id>. */
  to: string;
};

/**
 * Ruled library row for quizzes and Q&A sets. Designed to live inside a single
 * subject sheet divided by hairline rules rather than repeated heavy boxes.
 */
export function SetCard({ item, to }: SetCardProps) {
  return (
    <Link
      to={to}
      className="group flex min-h-16 flex-col justify-between gap-3 px-4 py-4 transition-colors hover:bg-surface-2/70 sm:flex-row sm:items-center sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <h3
          lang={item.language}
          className="text-base font-semibold leading-snug text-text group-hover:text-primary"
        >
          {item.title}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
          <Badge tone="primary" className="tabular-nums">
            {en.setCard.questions(item.questionCount)}
          </Badge>
          <span lang={item.language} className="font-medium text-text">
            {en.languages[item.language]}
          </span>
          {item.level ? <span>{item.level}</span> : null}
          <span>{en.setCard.updated(formatDate(item.updatedAt))}</span>
        </div>
      </div>

      <span className="inline-flex shrink-0 items-center gap-1.5 text-base font-semibold text-primary">
        <span>{en.common.open}</span>
        <ArrowRightIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
