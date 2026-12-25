import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQuiz, submitQuizAttempt } from '../api/quizzes';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Progress } from '../components/ui/Progress';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { optionLetter } from '../lib/format';
import { clearQuizSession, createQuizSession, loadQuizSession, saveQuizSession } from '../lib/storage';
import type { QuizSession } from '../lib/storage';
import type { QuizAttemptResult, QuizQuestion } from '../types';

type Result = { result: QuizAttemptResult; questions: QuizQuestion[] };

/** Plan §19: shuffled quiz session, answer checking, pause and results. */
export function QuizPlay() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [session, setSession] = useState<QuizSession | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const query = useQuery({ queryKey: ['quiz', id], queryFn: () => getQuiz(id as string), enabled: Boolean(id) });
  const submit = useMutation({
    mutationFn: (answers: { questionId: string; selectedIndex: number | null }[]) => submitQuizAttempt(id as string, answers),
    onSuccess: (attempt) => {
      if (!id || !query.data) return;
      clearQuizSession(user?.id ?? '', id);
      setResult({ result: attempt, questions: query.data.questions });
    },
  });

  useEffect(() => {
    if (!query.data || !user || session) return;
    const ids = query.data.questions.map((question) => question.id);
    setSession(loadQuizSession(user.id, query.data.id, ids) ?? createQuizSession(query.data.questions));
  }, [query.data, session, user]);

  useEffect(() => {
    if (session && user && id) saveQuizSession(user.id, id, session);
  }, [id, session, user]);

  if (!id) return <ErrorState text={en.errors.generic} />;
  if (query.isError) return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (query.isPending || !session) {
    return <div className="flex justify-center py-16"><Spinner label={en.common.loading} className="h-8 w-8 text-primary" /></div>;
  }
  const quiz = query.data;
  if (quiz.questions.length === 0) return <ErrorState text={en.quizPlay.noQuestions} />;
  if (result) {
    return <QuizResults result={result} onRetry={() => {
      clearQuizSession(user?.id ?? '', id);
      setResult(null);
      setSession(createQuizSession(quiz.questions));
    }} onBack={() => navigate(`/quizzes/${id}`)} />;
  }

  const question = quiz.questions.find((item) => item.id === session.questionOrder[session.index]);
  if (!question) return <ErrorState text={en.errors.generic} />;
  const currentSession = session;
  const optionOrder = session.optionOrders[session.index];
  const selected = session.answers[session.index];
  const checked = session.checked[session.index];
  const isLast = session.index === session.questionOrder.length - 1;
  const displayedCorrect = optionOrder.findIndex((original) => original === question.correctIndex);
  const update = (next: Partial<QuizSession>) => setSession((current) => (current ? { ...current, ...next } : current));
  const choose = (index: number) => {
    if (!checked) update({ answers: currentSession.answers.map((answer, i) => (i === currentSession.index ? index : answer)) });
  };
  function next() {
    if (!checked) return;
    if (!isLast) {
      update({ index: currentSession.index + 1 });
      return;
    }
    submit.mutate(currentSession.questionOrder.map((questionId, position) => ({
      questionId,
      selectedIndex: currentSession.answers[position] === null ? null : currentSession.optionOrders[position][currentSession.answers[position] as number],
    })));
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-text">{en.quizPlay.questionOf(session.index + 1, quiz.questions.length)}</p>
        <Button variant="ghost" onClick={() => navigate(`/quizzes/${id}`)}>{en.quizPlay.pause}</Button>
      </div>
      <Progress value={session.index + 1} max={quiz.questions.length} label={en.quizPlay.progressLabel} />
      <Card className="flex flex-col gap-5">
        <h1 className="text-xl font-semibold text-text">{question.question}</h1>
        <div className="flex flex-col gap-3">
          {optionOrder.map((originalIndex, displayIndex) => {
            const chosen = selected === displayIndex;
            const correct = checked && displayIndex === displayedCorrect;
            const wrong = checked && chosen && !correct;
            return <button type="button" key={`${question.id}-${originalIndex}`} disabled={checked} onClick={() => choose(displayIndex)} className={`min-h-12 rounded-control border px-4 py-3 text-left text-text transition-colors ${correct ? 'border-success bg-success/10' : wrong ? 'border-danger bg-danger/10' : chosen ? 'border-primary bg-primary/10' : 'border-line bg-bg hover:border-primary'}`}>
              <span className="font-semibold">{optionLetter(displayIndex)}. </span>{question.options[originalIndex]}{correct ? ' ✓' : wrong ? ' ✕' : ''}
            </button>;
          })}
        </div>
        {checked ? <p className="text-sm text-muted">{question.explanation}</p> : null}
      </Card>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="secondary" disabled={session.index === 0} onClick={() => update({ index: session.index - 1 })}>{en.quizPlay.previous}</Button>
        {!checked ? <Button disabled={selected === null} onClick={() => update({ checked: session.checked.map((value, i) => (i === session.index ? true : value)) })}>{en.quizPlay.check}</Button> : <Button loading={submit.isPending} onClick={next}>{isLast ? en.quizPlay.finish : en.quizPlay.next}</Button>}
      </div>
      {submit.isError ? <p role="alert" className="text-sm text-danger">{errorText(submit.error)}</p> : null}
    </div>
  );
}

function QuizResults({ result, onRetry, onBack }: { result: Result; onRetry: () => void; onBack: () => void }) {
  const percent = Math.round((result.result.score / Math.max(1, result.result.total)) * 100);
  const byId = useMemo(() => new Map(result.questions.map((question) => [question.id, question])), [result.questions]);
  return <div className="mx-auto flex max-w-2xl flex-col gap-5">
    <div><h1 className="text-2xl font-bold text-text">{en.quizPlay.complete}</h1><p className="text-lg font-semibold text-text">{en.quizPlay.score(result.result.score, result.result.total)}</p><p className="text-muted">{en.quizPlay.percentage(percent)}</p></div>
    <section className="flex flex-col gap-3"><h2 className="text-lg font-semibold text-text">{en.quizPlay.review}</h2>{result.result.answers.map((answer) => { const question = byId.get(answer.questionId); if (!question) return null; return <Card key={answer.questionId} className="flex flex-col gap-2"><p className="font-semibold text-text">{question.question}</p><p className={answer.isCorrect ? 'text-success' : 'text-danger'}>{answer.isCorrect ? '✓ ' : '✕ '}{answer.selectedIndex === null ? en.quizPlay.notAnswered : `${en.quizPlay.yourAnswer}: ${question.options[answer.selectedIndex]}`}</p>{!answer.isCorrect ? <p className="text-sm text-muted">{en.quizPlay.correctAnswer}: {question.options[answer.correctIndex]}</p> : null}</Card>; })}</section>
    <div className="flex flex-wrap gap-2"><Button onClick={onRetry}>{en.quizPlay.retry}</Button><Button variant="secondary" onClick={onBack}>{en.setDetail.addBack}</Button></div>
  </div>;
}
