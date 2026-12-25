import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { addQuizQuestions, deleteQuiz, getQuiz, patchQuiz } from '../api/quizzes';
import { JobProgress } from '../components/JobProgress';
import { QuestionEditor } from '../components/QuestionEditor';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import { formatDate, newDraftKey, optionLetter } from '../lib/format';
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

/** Plan §19: quiz detail and its answer-reveal state. */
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
      <div className="flex justify-center py-16">
        <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
      </div>
    );
  }
  if (query.isError) {
    return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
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
    if (drafts.length === 0 || drafts.some((draft) => !draft.question.trim() || draft.options.some((option) => !option.trim()))) {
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
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-text">{quiz.title}</h1>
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
          <Button variant="secondary" onClick={() => setDrafts((items) => [...items, { key: newDraftKey(), question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' }])}>
            {en.questionEditor.addQuestion}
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-muted">{quiz.subject}</p>
          <h1 className="text-2xl font-bold text-text">{quiz.title}</h1>
          <p className="text-sm text-muted">{en.setDetail.questionCount(quiz.questions.length)}</p>
        </div>
        <Button onClick={() => navigate(`/quizzes/${quiz.id}/play`)} disabled={quiz.questions.length === 0}>
          {en.setDetail.startQuiz}
        </Button>
      </div>

      {quiz.sourceType === 'topic' ? (
        <p className="rounded-control border border-line bg-accent/30 px-4 py-3 text-sm text-text">
          {en.setDetail.aiNote}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setShowAnswers((value) => !value)}>
          {showAnswers ? en.setDetail.hideAnswers : en.setDetail.showAnswers}
        </Button>
        <Button variant="secondary" onClick={startEditing}>{en.setDetail.edit}</Button>
        {quiz.hasSource ? <Button variant="secondary" onClick={() => setAddOpen(true)}>{en.setDetail.addHarder}</Button> : null}
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>{en.setDetail.delete}</Button>
      </div>

      {quiz.questions.length === 0 ? (
        <EmptyState title={en.quizPlay.noQuestions} />
      ) : showAnswers ? (
        <section className="flex flex-col gap-3" aria-label={en.setDetail.answersHeading}>
          <h2 className="text-lg font-semibold text-text">{en.setDetail.answersHeading}</h2>
          {quiz.questions.map((question, index) => (
            <Card key={question.id} className="flex flex-col gap-3">
              <h3 className="font-semibold text-text">
                {index + 1}. {question.question}
              </h3>
              <ol className="flex flex-col gap-2 text-sm text-text">
                {question.options.map((option, optionIndex) => (
                  <li
                    key={`${question.id}-${optionIndex}`}
                    className={optionIndex === question.correctIndex ? 'font-semibold text-success' : undefined}
                  >
                    {optionLetter(optionIndex)}. {option}
                    {optionIndex === question.correctIndex ? ' ✓' : ''}
                  </li>
                ))}
              </ol>
              {question.explanation ? <p className="text-sm text-muted">{question.explanation}</p> : null}
            </Card>
          ))}
        </section>
      ) : (
        <Card className="flex flex-col gap-2">
          <p className="text-sm text-muted">{en.setCard.updated(formatDate(quiz.updatedAt))}</p>
          <p className="text-text">{en.setDetail.showAnswers}</p>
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
            <Button variant="secondary" onClick={() => setAddOpen(false)}>{en.common.cancel}</Button>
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
