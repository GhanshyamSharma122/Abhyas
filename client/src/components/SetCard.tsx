import { Link } from 'react-router';
import { en } from '../i18n/en';
import { formatDate } from '../lib/format';
import type { SetSummary } from '../types';
import { Badge } from './ui/Badge';
import { Card } from './ui/Card';

export type SetCardProps = {
  item: SetSummary;
  /** Detail page of the set, for example /quizzes/<id>. */
  to: string;
};

export function SetCard({ item, to }: SetCardProps) {
  const meta = [item.subject, item.level].filter(Boolean).join(' · ');
  return (
    <Link to={to} className="group block h-full rounded-card">
      <Card className="flex h-full flex-col gap-2 transition-colors group-hover:border-primary">
        <h3 className="text-base font-semibold text-text">{item.title}</h3>
        {meta ? <p className="text-sm text-muted">{meta}</p> : null}
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm text-muted">
          <Badge tone="primary">{en.setCard.questions(item.questionCount)}</Badge>
          <span>{en.languages[item.language]}</span>
          <span>{en.setCard.updated(formatDate(item.updatedAt))}</span>
        </div>
      </Card>
    </Link>
  );
}
