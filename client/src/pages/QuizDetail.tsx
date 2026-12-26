import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { addQuizQuestions, deleteQuiz, getQuiz, patchQuiz } from '../api/quizzes';
import { JobProgress } from '../components/JobProgress';
import { QuestionEditor } from '../components/QuestionEditor';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import {
  CheckIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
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
import { cx, formatDate, newDraftKey, optionLetter } from '../lib/format';
import type { GenerationJob, QuizQuestion, QuizQuestionDraft } from '../types';

function toDrafts(questions: QuizQuestion[]): QuizQuestionDraft[] {
  return questions.map((question) => ({
    key: newDraftKey(),
    id: question.id,
    question: question.question,
    options: [...question.options] as [string, string, string, string],
    correctIndex: question.correctIndex,
    explanation: question.explanation,
  }));
}

function toPatchQuestions(drafts: QuizQuestionDraft[]) {
  return drafts.map(({ id, question, options, correctIndex, explanation }) => ({
    id,
    question: question.trim(),
    options: options.map((option) => option.trim()),
    correctIndex,
    explanation: explanation.trim(),
  }));
}

/** /quizzes/:id — quiz detail, answer preview, edit mode, add harder questions, and delete. */
export function QuizDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showAnswers, setShowAnswers] = useState(false);
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<QuizQuestionDraft[]>([]);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addCount, setAddCount] = useState('5');
  const [jobId, setJobId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['quiz', id],
    queryFn: () => getQuiz(id as string),
    enabled: Boolean(id),
  });

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (query.isPending) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-5" role="status" aria-label={en.common.loading}>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    );
  }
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

  const quiz = query.data;
  if (jobId) {
    return (
      <JobProgress
        jobId={jobId}
        onBack={() => setJobId(null)}
        onDone={(job: GenerationJob) => {
          setJobId(null);
          void qc.invalidateQueries({ queryKey: ['quiz', id] });
          void qc.invalidateQueries({ queryKey: ['quizzes'] });
          void qc.invalidateQueries({ queryKey: ['stats'] });
          toast(job.result?.added ? en.setDetail.added : en.setDetail.added);
        }}
      />
    );
  }

  function startEditing() {
    setDrafts(toDrafts(quiz.questions));
    setEditing(true);
  }

  function changed() {
    return JSON.stringify(toPatchQuestions(drafts)) !== JSON.stringify(toPatchQuestions(toDrafts(quiz.questions)));
  }

  async function saveEdits() {
    if (
      drafts.length === 0 ||
      drafts.some((draft) => !draft.question.trim() || draft.options.some((option) => !option.trim()))
    ) {
      toast(en.common.requiredField);
      return;
    }
    try {
      await patchQuiz(quiz.id, { questions: toPatchQuestions(drafts) });
      setEditing(false);
      await qc.invalidateQueries({ queryKey: ['quiz', id] });
      await qc.invalidateQueries({ queryKey: ['quizzes'] });
      toast(en.setDetail.saved);
    } catch (err) {
      toast(errorText(err));
    }
  }

  async function confirmDelete() {
    try {
      await deleteQuiz(quiz.id);
      await qc.invalidateQueries({ queryKey: ['quizzes'] });
      await qc.invalidateQueries({ queryKey: ['stats'] });
      navigate('/');
    } catch (err) {
      toast(errorText(err));
    }
  }

  async function generateMore() {
    const count = Number(addCount);
    if (!Number.isInteger(count) || count < 1 || count > 50) return;
    try {
      const result = await addQuizQuestions(quiz.id, { count });
      setAddOpen(false);
      setJobId(result.jobId);
    } catch (err) {
      toast(errorText(err));
    }
  }

  if (editing) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 lang={quiz.language} className="text-2xl font-bold text-text">
            {quiz.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => (changed() ? setDiscardOpen(true) : setEditing(false))}>
              {en.common.cancel}
            </Button>
            <Button onClick={() => void saveEdits()}>{en.common.save}</Button>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          {drafts.map((draft, index) => (
            <QuestionEditor
              key={draft.key}
              kind="quiz"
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
                { key: newDraftKey(), question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' },
              ])
            }
          >
            <PlusIcon className="h-5 w-5" />
            <span>{en.questionEditor.addQuestion}</span>
          </Button>
        </div>
        <ConfirmDialog
          open={discardOpen}
          title={en.setDetail.discardTitle}
          text={en.setDetail.discardText}
          confirmLabel={en.setDetail.discard}
          cancelLabel={en.setDetail.keepEditing}
          onCancel={() => setDiscardOpen(false)}
          onConfirm={() => {
            setDiscardOpen(false);
            setEditing(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <h1 lang={quiz.language} className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {quiz.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
            <Badge tone="primary" className="tabular-nums">
              {en.setDetail.questionCount(quiz.questions.length)}
            </Badge>
            <span lang={quiz.language} className="font-medium text-text">
              {en.languages[quiz.language]}
            </span>
            <span>{quiz.subject}</span>
            {quiz.level ? <span>{quiz.level}</span> : null}
            <span>{en.setCard.updated(formatDate(quiz.updatedAt))}</span>
          </div>
        </div>
        <Button
          onClick={() => navigate(`/quizzes/${quiz.id}/play`)}
          disabled={quiz.questions.length === 0}
          className="w-full shrink-0 sm:w-auto sm:px-6"
        >
          <PlayIcon className="h-4 w-4" />
          <span>{en.setDetail.startQuiz}</span>
        </Button>
      </div>

      {quiz.sourceType === 'topic' ? <StatusBanner tone="accent" title={en.setDetail.aiNote} /> : null}

      <div className="flex flex-wrap gap-2 border-y border-line py-3">
        <Button variant="secondary" onClick={() => setShowAnswers((value) => !value)}>
          {showAnswers ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
          <span>{showAnswers ? en.setDetail.hideAnswers : en.setDetail.showAnswers}</span>
        </Button>
        <Button variant="secondary" onClick={startEditing}>
          <EditIcon className="h-5 w-5" />
          <span>{en.setDetail.edit}</span>
        </Button>
        {quiz.hasSource ? (
          <Button variant="secondary" onClick={() => setAddOpen(true)}>
            <PlusIcon className="h-5 w-5" />
            <span>{en.setDetail.addHarder}</span>
          </Button>
        ) : null}
        <Button variant="ghost" className="!text-danger hover:!bg-danger-soft" onClick={() => setDeleteOpen(true)}>
          <TrashIcon className="h-5 w-5" />
          <span>{en.setDetail.delete}</span>
        </Button>
      </div>

      {quiz.questions.length === 0 ? (
        <EmptyState title={en.quizPlay.noQuestions} />
      ) : showAnswers ? (
        <section className="flex flex-col gap-3" aria-label={en.setDetail.answersHeading}>
          <h2 className="text-lg font-semibold text-text">{en.setDetail.answersHeading}</h2>
          <div className="overflow-hidden rounded-card border border-line bg-surface sheet-shadow divide-y divide-line">
            {quiz.questions.map((question, index) => (
              <article key={question.id} lang={quiz.language} className="flex flex-col gap-3 p-5">
                <h3 className="text-base font-semibold leading-snug text-text">
                  <span className="tabular-nums text-muted">{index + 1}. </span>
                  {question.question}
                </h3>
                <ol className="flex flex-col gap-2 text-base text-text">
                  {question.options.map((option, optionIndex) => {
                    const correct = optionIndex === question.correctIndex;
                    return (
                      <li
                        key={`${question.id}-${optionIndex}`}
                        className={cx(
                          'flex items-start gap-2 rounded-control px-3 py-2',
                          correct ? 'border border-success/30 bg-success-soft font-semibold text-success' : 'text-text',
                        )}
                      >
                        {correct ? <CheckIcon className="mt-1 h-4 w-4 shrink-0" /> : null}
                        <span className="min-w-0 flex-1">
                          {optionLetter(optionIndex)}. {option}
                        </span>
                      </li>
                    );
                  })}
                </ol>
                {question.explanation ? (
                  <p className="text-sm leading-relaxed text-muted">{question.explanation}</p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-line">
            {quiz.questions.map((question, index) => (
              <li key={question.id} lang={quiz.language} className="px-5 py-4 text-base text-text">
                <span className="tabular-nums font-semibold text-muted">{index + 1}. </span>
                <span>{question.question}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title={en.setDetail.delete}
        text={en.setDetail.deleteConfirm}
        confirmLabel={en.setDetail.delete}
        danger
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void confirmDelete()}
      />
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={en.setDetail.addHarder}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              {en.common.cancel}
            </Button>
            <Button onClick={() => void generateMore()}>{en.setDetail.generate}</Button>
          </>
        }
      >
        <Input
          label={en.setDetail.addCountLabel}
          hint={en.setDetail.addCountHint(50)}
          type="number"
          min={1}
          max={50}
          value={addCount}
          onChange={(event) => setAddCount(event.target.value)}
        />
      </Modal>
    </div>
  );
}
