import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQnaSet, submitQnaAttempt } from '../api/qnaSets';
import { GradeResult } from '../components/GradeResult';
import { PhotoInput } from '../components/PhotoInput';
import { SpeakButton } from '../components/SpeakButton';
import { VoiceInput } from '../components/VoiceInput';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Progress } from '../components/ui/Progress';
import { Spinner } from '../components/ui/Spinner';
import { Textarea } from '../components/ui/Textarea';
import { en } from '../i18n/en';
import { appendText } from '../lib/format';
import type { InputMode, QnaAttemptResult } from '../types';

/** Plan §19: typed, voice and photo Q&A practice with grading results. */
export function QnaPractice() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('typed');
  const [grade, setGrade] = useState<QnaAttemptResult | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const query = useQuery({ queryKey: ['qnaSet', id], queryFn: () => getQnaSet(id as string), enabled: Boolean(id) });
  const submit = useMutation({
    mutationFn: () => submitQnaAttempt(id as string, { questionId: query.data?.questions[index].id as string, userAnswer: answer.trim(), inputMode }),
    onSuccess: (result) => { setGrade(result); if (result.score !== null) setScores((items) => [...items, result.score as number]); void qc.invalidateQueries({ queryKey: ['attempts', id] }); void qc.invalidateQueries({ queryKey: ['stats'] }); },
  });

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (query.isError) return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <div className="flex justify-center py-16"><Spinner label={en.common.loading} className="h-8 w-8 text-primary" /></div>;
  const set = query.data;
  if (set.questions.length === 0) return <ErrorState text={en.practice.emptyQuestions} />;
  const complete = index >= set.questions.length;
  if (complete) {
    const average = scores.length ? (scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1).replace(/\.0$/, '') : '—';
    return <div className="mx-auto flex max-w-2xl flex-col gap-5"><h1 className="text-2xl font-bold text-text">{en.practice.complete}</h1><p className="text-lg text-text">{en.practice.average(average, scores.length)}</p><Button variant="secondary" onClick={() => navigate(`/qna/${id}`)}>{en.practice.backToSet}</Button></div>;
  }
  const question = set.questions[index];

  function append(value: string, mode: InputMode) { setAnswer((current) => appendText(current, value)); setInputMode(mode); }
  function resetForNext() { setAnswer(''); setInputMode('typed'); setGrade(null); setIndex((value) => value + 1); }

  return <div className="mx-auto flex max-w-2xl flex-col gap-5">
    <div className="flex items-center justify-between gap-3"><p className="font-semibold text-text">{en.practice.questionOf(index + 1, set.questions.length)}</p><SpeakButton text={question.question} language={set.language} label={en.practice.readQuestion} /></div>
    <Progress value={index + 1} max={set.questions.length} label={en.practice.progressLabel} />
    <Card className="flex flex-col gap-5"><h1 className="text-xl font-semibold text-text">{question.question}</h1>{grade ? <GradeResult key={`${question.id}:${scores.length}`} result={grade} question={question} language={set.language} aiGenerated={set.sourceType === 'topic'} canReveal /> : <><Textarea label={en.practice.answerLabel} placeholder={en.practice.placeholder} rows={8} value={answer} onChange={(event) => { setAnswer(event.target.value); setInputMode('typed'); }} /><div className="flex flex-wrap gap-3"><VoiceInput language={set.language} onTranscript={(text) => append(text, 'voice')} /><PhotoInput language={set.language} onText={(text) => append(text, 'photo')} /></div><Button loading={submit.isPending} disabled={!answer.trim()} onClick={() => submit.mutate()}>{submit.isPending ? en.practice.grading : en.practice.submit}</Button>{submit.isError ? <p role="alert" className="text-sm text-danger">{errorText(submit.error)}</p> : null}</>}</Card>
    {grade ? <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => { setAnswer(''); setInputMode('typed'); setGrade(null); }}>{en.practice.tryAgain}</Button><Button onClick={resetForNext}>{index === set.questions.length - 1 ? en.practice.next : en.practice.next}</Button></div> : null}
  </div>;
}
