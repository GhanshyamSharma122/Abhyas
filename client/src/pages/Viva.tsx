import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQnaSet, gradeFollowUp, requestFollowUp, submitQnaAttempt } from '../api/qnaSets';
import { GradeResult } from '../components/GradeResult';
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
import type { FollowUpGradeResult, InputMode, QnaAttemptResult } from '../types';

type Phase = 'intro' | 'answer' | 'followup' | 'done';

/** Plan §19 P1: viva questions with one follow-up for a missing point. */
export function Viva() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [mode, setMode] = useState<InputMode>('typed');
  const [grade, setGrade] = useState<QnaAttemptResult | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [followGrade, setFollowGrade] = useState<FollowUpGradeResult | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const query = useQuery({ queryKey: ['qnaSet', id], queryFn: () => getQnaSet(id as string), enabled: Boolean(id) });
  const submit = useMutation({ mutationFn: () => submitQnaAttempt(id as string, { questionId: query.data?.questions[index].id as string, userAnswer: answer.trim(), inputMode: mode }), onSuccess: (result) => { setGrade(result); if (result.score !== null) setScores((items) => [...items, result.score as number]); if (result.missing.length) follow.mutate(result.missing[0]); else setPhase('answer'); } });
  const follow = useMutation({ mutationFn: (missedPoint: string) => requestFollowUp(id as string, { questionId: query.data?.questions[index].id as string, missedPoint }), onSuccess: (result) => { setFollowUp(result.question); setPhase('followup'); } });
  const gradeFollow = useMutation({ mutationFn: () => gradeFollowUp(id as string, { followUp, missedPoint: grade?.missing[0] ?? '', userAnswer: followUp }), onSuccess: (result) => setFollowGrade(result) });

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (query.isError) return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <div className="flex justify-center py-16"><Spinner label={en.common.loading} className="h-8 w-8 text-primary" /></div>;
  const set = query.data;
  if (!set.questions.length) return <ErrorState text={en.viva.emptyQuestions} />;
  if (phase === 'done') { const average = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1).replace(/\.0$/, '') : '—'; return <div className="mx-auto flex max-w-2xl flex-col gap-5"><h1 className="text-2xl font-bold text-text">{en.viva.complete}</h1><p className="text-lg text-text">{en.practice.average(average, scores.length)}</p><Button variant="secondary" onClick={() => navigate(`/qna/${id}`)}>{en.viva.backToSet}</Button></div>; }
  const question = set.questions[index];
  function append(value: string, nextMode: InputMode) { setAnswer((current) => appendText(current, value)); setMode(nextMode); }
  function next() { if (index >= set.questions.length - 1) setPhase('done'); else { setIndex((value) => value + 1); setAnswer(''); setMode('typed'); setGrade(null); setFollowUp(''); setFollowGrade(null); setPhase('answer'); } }

  if (phase === 'intro') return <Card className="mx-auto flex max-w-2xl flex-col gap-4"><h1 className="text-2xl font-bold text-text">{en.viva.start}</h1><p className="text-text">{en.viva.intro}</p><Button onClick={() => setPhase('answer')}>{en.viva.start}</Button></Card>;
  return <div className="mx-auto flex max-w-2xl flex-col gap-5"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-text">{en.viva.questionOf(index + 1, set.questions.length)}</p><SpeakButton text={phase === 'followup' ? followUp : question.question} language={set.language} label={phase === 'followup' ? en.viva.readFollowUp : en.viva.readQuestion} /></div><Progress value={index + 1} max={set.questions.length} label={en.viva.progressLabel} /><Card className="flex flex-col gap-4"><h1 className="text-xl font-semibold text-text">{phase === 'followup' ? followUp : question.question}</h1>{grade && phase !== 'followup' ? <GradeResult result={grade} question={question} language={set.language} aiGenerated={set.sourceType === 'topic'} canReveal={!follow.isPending} /> : null}{phase === 'followup' ? <>{followGrade ? <p className={followGrade.covered ? 'text-success' : 'text-danger'}>{followGrade.covered ? en.viva.followUpCovered : en.viva.followUpNotCovered}: {followGrade.feedback}</p> : <><Textarea label={en.viva.answerLabel} placeholder={en.viva.placeholder} rows={6} value={answer} onChange={(event) => setAnswer(event.target.value)} /><VoiceInput language={set.language} onTranscript={(text) => append(text, 'voice')} /><Button loading={gradeFollow.isPending} disabled={!answer.trim()} onClick={() => void gradeFollow.mutate()}>{en.viva.submit}</Button></>}</> : !grade ? <><Textarea label={en.viva.answerLabel} placeholder={en.viva.placeholder} rows={6} value={answer} onChange={(event) => { setAnswer(event.target.value); setMode('typed'); }} /><VoiceInput language={set.language} onTranscript={(text) => append(text, 'voice')} /><Button loading={submit.isPending || follow.isPending} disabled={!answer.trim()} onClick={() => void submit.mutate()}>{en.viva.submit}</Button></> : null}{submit.isError || follow.isError || gradeFollow.isError ? <p role="alert" className="text-sm text-danger">{errorText(submit.error ?? follow.error ?? gradeFollow.error)}</p> : null}</Card>{(grade && !follow.isPending && !follow.isError && (!grade.missing.length || followUp)) || followGrade ? <Button onClick={next}>{en.viva.nextQuestion}</Button> : null}</div>;
}
