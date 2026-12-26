import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { addQnaQuestions, deleteQnaSet, getQnaSet, listQnaAttempts, patchQnaSet } from '../api/qnaSets';
import { errorText } from '../api/http';
import { JobProgress } from '../components/JobProgress';
import { QuestionEditor } from '../components/QuestionEditor';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorState } from '../components/ui/ErrorState';
import {
  ChevronDownIcon,
  EditIcon,
  HistoryIcon,
  MessageSquareIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
} from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import { cx, formatDate, formatDateTime, newDraftKey } from '../lib/format';
import type { GenerationJob, QnaQuestionDraft } from '../types';

function draftsFrom(questions: Awaited<ReturnType<typeof getQnaSet>>['questions']): QnaQuestionDraft[] {
  return questions.map((question) => ({
    key: newDraftKey(),
    id: question.id,
    question: question.question,
    answer: question.answer,
    keywordsText: question.keywords.join(', '),
    keyPoints: question.keyPoints.map((point) => ({ key: newDraftKey(), text: point.text, weight: point.weight })),
  }));
}

function patchQuestions(drafts: QnaQuestionDraft[]) {
  return drafts.map(({ id, question, answer, keywordsText, keyPoints }) => ({
    id,
    question: question.trim(),
    answer: answer.trim(),
    keywords: keywordsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    keyPoints: keyPoints
      .filter((point) => point.text.trim())
      .map((point) => ({ text: point.text.trim(), weight: point.weight })),
  }));
}

/** /qna/:id — Q&A set detail with collapsed benchmark answers, history, edit, and viva. */
export function QnaDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<QnaQuestionDraft[]>([]);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [count, setCount] = useState('5');
  const [jobId, setJobId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['qnaSet', id], queryFn: () => getQnaSet(id as string), enabled: Boolean(id) });
  const history = useQuery({
    queryKey: ['attempts', id],
    queryFn: () => listQnaAttempts(id as string),
    enabled: historyOpen && Boolean(id),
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
      <div className="mx-auto flex max-w-3xl flex-col gap-5" role="status" aria-label={en.common.loading}>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    );
  }

  const setId = id;
  const set = query.data;
  if (jobId) {
    return (
      <JobProgress
        jobId={jobId}
        onBack={() => setJobId(null)}
        onDone={(job: GenerationJob) => {
          setJobId(null);
          void qc.invalidateQueries({ queryKey: ['qnaSet', setId] });
          void qc.invalidateQueries({ queryKey: ['qnaSets'] });
          toast(job.result?.added ? en.setDetail.added : en.setDetail.added);
        }}
      />
    );
  }

  async function save() {
    if (drafts.length === 0 || drafts.some((draft) => !draft.question.trim() || !draft.answer.trim())) {
      toast(en.common.requiredField);
      return;
    }
    try {
      await patchQnaSet(setId, { questions: patchQuestions(drafts) });
      setEditing(false);
      await qc.invalidateQueries({ queryKey: ['qnaSet', setId] });
      await qc.invalidateQueries({ queryKey: ['qnaSets'] });
      toast(en.setDetail.saved);
    } catch (err) {
      toast(errorText(err));
    }
  }

  async function generate() {
    const value = Number(count);
    if (!Number.isInteger(value) || value < 1 || value > 50) return;
    try {
      const result = await addQnaQuestions(setId, { count: value });
      setAddOpen(false);
      setJobId(result.jobId);
    } catch (err) {
      toast(errorText(err));
    }
  }

  async function remove() {
    try {
      await deleteQnaSet(setId);
      await qc.invalidateQueries({ queryKey: ['qnaSets'] });
      await qc.invalidateQueries({ queryKey: ['stats'] });
      navigate('/');
    } catch (err) {
      toast(errorText(err));
    }
  }

  if (editing) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 lang={set.language} className="text-2xl font-bold text-text">
            {set.title}
          </h1>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              {en.common.cancel}
            </Button>
            <Button onClick={() => void save()}>{en.common.save}</Button>
          </div>
        </div>
        {drafts.map((draft, index) => (
          <QuestionEditor
            key={draft.key}
            kind="qna"
            index={index + 1}
            question={draft}
            onChange={(next) => setDrafts((items) => items.map((item, i) => (i === index ? next : item)))}
            onRemove={drafts.length > 1 ? () => setDrafts((items) => items.filter((_, i) => i !== index)) : undefined}
          />
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            setDrafts((items) => [
              ...items,
              { key: newDraftKey(), question: '', answer: '', keywordsText: '', keyPoints: [] },
            ])
          }
        >
          <PlusIcon className="h-5 w-5" />
          <span>{en.questionEditor.addQuestion}</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <h1 lang={set.language} className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {set.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
            <Badge tone="accent" className="tabular-nums">
              {en.setDetail.questionCount(set.questions.length)}
            </Badge>
            <span lang={set.language} className="font-medium text-text">
              {en.languages[set.language]}
            </span>
            <span>{set.subject}</span>
            {set.level ? <span>{set.level}</span> : null}
            <span>{en.setCard.updated(formatDate(set.updatedAt))}</span>
          </div>
        </div>
        <Button
          onClick={() => navigate(`/qna/${id}/practice`)}
          disabled={set.questions.length === 0}
          className="w-full shrink-0 sm:w-auto sm:px-6"
        >
          <PlayIcon className="h-4 w-4" />
          <span>{en.setDetail.practise}</span>
        </Button>
      </div>

      {set.sourceType === 'topic' ? <StatusBanner tone="accent" title={en.setDetail.aiNote} /> : null}

      <div className="flex flex-wrap gap-2 border-y border-line py-3">
        <Button variant="secondary" onClick={() => navigate(`/viva/${id}`)}>
          <MessageSquareIcon className="h-5 w-5" />
          <span>{en.setDetail.viva}</span>
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDrafts(draftsFrom(set.questions));
            setEditing(true);
          }}
        >
          <EditIcon className="h-5 w-5" />
          <span>{en.setDetail.edit}</span>
        </Button>
        {set.hasSource ? (
          <Button variant="secondary" onClick={() => setAddOpen(true)}>
            <PlusIcon className="h-5 w-5" />
            <span>{en.setDetail.addMore}</span>
          </Button>
        ) : null}
        <Button variant="secondary" onClick={() => setHistoryOpen(true)}>
          <HistoryIcon className="h-5 w-5" />
          <span>{en.setDetail.history}</span>
        </Button>
        <Button variant="ghost" className="!text-danger hover:!bg-danger-soft" onClick={() => setDeleteOpen(true)}>
          <TrashIcon className="h-5 w-5" />
          <span>{en.setDetail.delete}</span>
        </Button>
      </div>

      {set.questions.length === 0 ? (
        <Card>
          <p className="text-base text-muted">{en.practice.emptyQuestions}</p>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
          {set.questions.map((question, index) => {
            const expanded = Boolean(openIds[question.id]);
            return (
              <article key={question.id} lang={set.language} className="flex flex-col gap-3 p-5">
                <h2 className="text-base font-semibold leading-snug text-text">
                  <span className="tabular-nums text-muted">{index + 1}. </span>
                  {question.question}
                </h2>
                <div>
                  <Button
                    variant="secondary"
                    aria-expanded={expanded}
                    onClick={() => setOpenIds((prev) => ({ ...prev, [question.id]: !prev[question.id] }))}
                  >
                    <ChevronDownIcon
                      className={cx('h-4 w-4 transition-transform duration-150', expanded && 'rotate-180')}
                    />
                    <span>{expanded ? en.setDetail.hideAnswer : en.setDetail.showAnswer}</span>
                  </Button>
                </div>
                {expanded ? (
                  <div className="flex flex-col gap-3 rounded-control border border-line bg-surface-2 p-4">
                    <p className="whitespace-pre-wrap text-base leading-relaxed text-text">{question.answer}</p>
                    {question.keyPoints.length > 0 ? (
                      <div className="border-t border-line pt-3">
                        <p className="mb-1.5 text-sm font-semibold text-text">{en.setDetail.keyPoints}</p>
                        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                          {question.keyPoints.map((point) => (
                            <li key={point.id}>
                              <span className="text-text">{point.text}</span> ({en.setDetail.weight(point.weight)})
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title={en.setDetail.delete}
        text={en.setDetail.deleteConfirm}
        confirmLabel={en.setDetail.delete}
        danger
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void remove()}
      />
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={en.setDetail.addMore}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              {en.common.cancel}
            </Button>
            <Button onClick={() => void generate()}>{en.setDetail.generate}</Button>
          </>
        }
      >
        <Input
          label={en.setDetail.addCountLabel}
          hint={en.setDetail.addCountHint(50)}
          type="number"
          min={1}
          max={50}
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
      </Modal>
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={en.qna.historyTitle} size="lg">
        {history.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : history.isError ? (
          <ErrorState
            text={errorText(history.error)}
            onRetry={() => {
              void history.refetch();
            }}
          />
        ) : history.data?.length ? (
          <div className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
            {history.data.map((attempt) => (
              <div key={attempt.id} className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-semibold text-text">{attempt.question}</span>
                  <Badge tone={attempt.score !== null && attempt.score >= 6 ? 'success' : 'accent'} className="tabular-nums">
                    {en.qna.scoreOf(attempt.score)}
                  </Badge>
                </div>
                <p className="text-sm text-muted">{formatDateTime(attempt.createdAt)}</p>
                <p className="whitespace-pre-wrap rounded-control bg-surface-2 px-3 py-2 text-base text-text">
                  {attempt.userAnswer}
                </p>
                {attempt.feedback ? <p className="text-sm leading-relaxed text-muted">{attempt.feedback}</p> : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-base text-muted">{en.qna.noAttempts}</p>
        )}
      </Modal>
    </div>
  );
}
