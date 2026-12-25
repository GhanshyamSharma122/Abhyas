import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { addQnaQuestions, deleteQnaSet, getQnaSet, listQnaAttempts, patchQnaSet } from '../api/qnaSets';
import { errorText } from '../api/http';
import { JobProgress } from '../components/JobProgress';
import { QuestionEditor } from '../components/QuestionEditor';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import { formatDateTime, newDraftKey } from '../lib/format';
import type { GenerationJob, QnaQuestionDraft } from '../types';

function draftsFrom(questions: Awaited<ReturnType<typeof getQnaSet>>['questions']): QnaQuestionDraft[] {
  return questions.map((question) => ({
    key: newDraftKey(), id: question.id, question: question.question, answer: question.answer,
    keywordsText: question.keywords.join(', '),
    keyPoints: question.keyPoints.map((point) => ({ key: newDraftKey(), text: point.text, weight: point.weight })),
  }));
}

function patchQuestions(drafts: QnaQuestionDraft[]) {
  return drafts.map(({ id, question, answer, keywordsText, keyPoints }) => ({
    id, question: question.trim(), answer: answer.trim(),
    keywords: keywordsText.split(',').map((item) => item.trim()).filter(Boolean),
    keyPoints: keyPoints.filter((point) => point.text.trim()).map((point) => ({ text: point.text.trim(), weight: point.weight })),
  }));
}

/** Plan §19: Q&A set detail, history, editing and generation actions. */
export function QnaDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<QnaQuestionDraft[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [count, setCount] = useState('5');
  const [jobId, setJobId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['qnaSet', id], queryFn: () => getQnaSet(id as string), enabled: Boolean(id) });
  const history = useQuery({ queryKey: ['attempts', id], queryFn: () => listQnaAttempts(id as string), enabled: historyOpen && Boolean(id) });

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (query.isError) return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <div className="flex justify-center py-16"><Spinner label={en.common.loading} className="h-8 w-8 text-primary" /></div>;
  const setId = id;
  const set = query.data;
  if (jobId) return <JobProgress jobId={jobId} onBack={() => setJobId(null)} onDone={(job: GenerationJob) => { setJobId(null); void qc.invalidateQueries({ queryKey: ['qnaSet', setId] }); void qc.invalidateQueries({ queryKey: ['qnaSets'] }); toast(job.result?.added ? en.setDetail.added : en.setDetail.added); }} />;

  async function save() {
    if (drafts.length === 0 || drafts.some((draft) => !draft.question.trim() || !draft.answer.trim())) { toast(en.common.requiredField); return; }
    try { await patchQnaSet(setId, { questions: patchQuestions(drafts) }); setEditing(false); await qc.invalidateQueries({ queryKey: ['qnaSet', setId] }); await qc.invalidateQueries({ queryKey: ['qnaSets'] }); toast(en.setDetail.saved); } catch (err) { toast(errorText(err)); }
  }
  async function generate() {
    const value = Number(count);
    if (!Number.isInteger(value) || value < 1 || value > 50) return;
    try { const result = await addQnaQuestions(setId, { count: value }); setAddOpen(false); setJobId(result.jobId); } catch (err) { toast(errorText(err)); }
  }
  async function remove() {
    try { await deleteQnaSet(setId); await qc.invalidateQueries({ queryKey: ['qnaSets'] }); navigate('/'); } catch (err) { toast(errorText(err)); }
  }

  if (editing) return <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-text">{set.title}</h1><div className="flex gap-2"><Button variant="secondary" onClick={() => setEditing(false)}>{en.common.cancel}</Button><Button onClick={() => void save()}>{en.common.save}</Button></div></div>
    {drafts.map((draft, index) => <QuestionEditor key={draft.key} kind="qna" index={index + 1} question={draft} onChange={(next) => setDrafts((items) => items.map((item, i) => i === index ? next : item))} onRemove={drafts.length > 1 ? () => setDrafts((items) => items.filter((_, i) => i !== index)) : undefined} />)}
    <Button variant="secondary" onClick={() => setDrafts((items) => [...items, { key: newDraftKey(), question: '', answer: '', keywordsText: '', keyPoints: [] }])}>{en.questionEditor.addQuestion}</Button>
  </div>;

  return <div className="flex flex-col gap-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-sm text-muted">{set.subject}</p><h1 className="text-2xl font-bold text-text">{set.title}</h1><p className="text-sm text-muted">{en.setDetail.questionCount(set.questions.length)}</p></div><Button onClick={() => navigate(`/qna/${id}/practice`)}>{en.setDetail.practise}</Button></div>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => navigate(`/viva/${id}`)}>{en.setDetail.viva}</Button><Button variant="secondary" onClick={() => { setDrafts(draftsFrom(set.questions)); setEditing(true); }}>{en.setDetail.edit}</Button>{set.hasSource ? <Button variant="secondary" onClick={() => setAddOpen(true)}>{en.setDetail.addMore}</Button> : null}<Button variant="secondary" onClick={() => setHistoryOpen(true)}>{en.setDetail.history}</Button><Button variant="danger" onClick={() => setDeleteOpen(true)}>{en.setDetail.delete}</Button></div>
    {set.sourceType === 'topic' ? <p className="rounded-control border border-line bg-accent/30 px-4 py-3 text-sm text-text">{en.setDetail.aiNote}</p> : null}
    {set.questions.length === 0 ? <Card><p className="text-muted">{en.practice.emptyQuestions}</p></Card> : set.questions.map((question, index) => <Card key={question.id} className="flex flex-col gap-3"><h2 className="font-semibold text-text">{index + 1}. {question.question}</h2><p className="whitespace-pre-wrap text-text">{question.answer}</p>{question.keyPoints.length > 0 ? <ul className="list-disc pl-5 text-sm text-muted">{question.keyPoints.map((point) => <li key={point.id}>{point.text} ({en.setDetail.weight(point.weight)})</li>)}</ul> : null}</Card>)}
    <ConfirmDialog open={deleteOpen} title={en.setDetail.delete} text={en.setDetail.deleteConfirm} confirmLabel={en.setDetail.delete} danger onCancel={() => setDeleteOpen(false)} onConfirm={() => void remove()} />
    <Modal open={addOpen} onClose={() => setAddOpen(false)} title={en.setDetail.addMore} footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>{en.common.cancel}</Button><Button onClick={() => void generate()}>{en.setDetail.generate}</Button></>}><Input label={en.setDetail.addCountLabel} hint={en.setDetail.addCountHint(50)} type="number" min={1} max={50} value={count} onChange={(event) => setCount(event.target.value)} /></Modal>
    <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={en.qna.historyTitle} size="lg">{history.isPending ? <Spinner label={en.common.loading} /> : history.isError ? <ErrorState text={errorText(history.error)} onRetry={() => void history.refetch()} /> : history.data?.length ? <div className="flex flex-col gap-3">{history.data.map((attempt) => <Card key={attempt.id} className="flex flex-col gap-2"><div className="flex justify-between gap-3"><span className="font-semibold text-text">{attempt.question}</span><span className="shrink-0 text-sm text-muted">{en.qna.scoreOf(attempt.score)}</span></div><p className="text-sm text-muted">{formatDateTime(attempt.createdAt)}</p><p className="whitespace-pre-wrap text-text">{attempt.userAnswer}</p><p className="text-sm text-text">{attempt.feedback}</p></Card>)}</div> : <p className="text-muted">{en.qna.noAttempts}</p>}</Modal>
  </div>;
}
