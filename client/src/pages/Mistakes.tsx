import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { deleteMistake, listMistakes, patchMistake } from '../api/mistakes';
import { errorText } from '../api/http';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Progress } from '../components/ui/Progress';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { formatDate, optionLetter } from '../lib/format';
import { clearMistakesSession, createMistakesSession, loadMistakesSession, saveMistakesSession } from '../lib/storage';
import type { MistakesSession } from '../lib/storage';
import type { Mistake } from '../types';

/** Plan §19: mistake cards and a resumable practice session. */
export function Mistakes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [session, setSession] = useState<MistakesSession | null>(null);
  const [checked, setChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const query = useQuery({ queryKey: ['mistakes'], queryFn: listMistakes });
  const change = useMutation({ mutationFn: ({ id, patch }: { id: string; patch: { mastered: boolean } | { wrongAnswer: number } }) => patchMistake(id, patch), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['mistakes'] }); void qc.invalidateQueries({ queryKey: ['stats'] }); } });

  useEffect(() => {
    if (!user || !query.data || session) return;
    const ids = query.data.filter((item) => !item.mastered).map((item) => item.id);
    setSession(loadMistakesSession(user.id, new Set(ids)) ?? (ids.length ? createMistakesSession(ids) : null));
  }, [query.data, session, user]);
  useEffect(() => { if (session && user) saveMistakesSession(user.id, session); }, [session, user]);

  if (query.isPending) return <div className="flex justify-center py-16"><Spinner label={en.common.loading} className="h-8 w-8 text-primary" /></div>;
  if (query.isError) return <ErrorState text={errorText(query.error)} onRetry={() => void query.refetch()} />;
  const mistakes = query.data.filter((item) => !item.mastered);
  if (!session) return <div className="flex flex-col gap-6"><h1 className="text-2xl font-bold text-text">{en.common.mistakes}</h1>{mistakes.length ? <><div className="grid gap-3">{mistakes.map((mistake) => <MistakeCard key={mistake.id} mistake={mistake} onRemove={() => { void deleteMistake(mistake.id).then(() => qc.invalidateQueries({ queryKey: ['mistakes'] })); }} />)}</div><Button onClick={() => setSession(createMistakesSession(mistakes.map((item) => item.id)))}>{en.mistakes.start}</Button></> : <Card><p className="text-center text-text">{en.mistakes.empty}</p></Card>}</div>;
  const current = mistakes.find((item) => item.id === session.ids[session.index]);
  if (!current) { clearMistakesSession(user?.id ?? ''); return <Card><p className="text-text">{en.mistakes.done(correctCount, session.ids.length)}</p></Card>; }
  const active = current;
  function check(index: number | null) { if (checked) return; const isCorrect = index === active.correctIndex; setChecked(true); if (isCorrect) { setCorrectCount((value) => value + 1); change.mutate({ id: active.id, patch: { mastered: true } }); } else change.mutate({ id: active.id, patch: { wrongAnswer: index ?? -1 } }); }
  function next() { setChecked(false); setSession((value) => value ? { ...value, index: value.index + 1 } : value); }
  return <div className="mx-auto flex max-w-2xl flex-col gap-5"><div className="flex items-center justify-between"><p className="font-semibold text-text">{en.mistakes.questionOf(session.index + 1, session.ids.length)}</p><Button variant="ghost" onClick={() => navigate('/mistakes')}>{en.mistakes.back}</Button></div><Progress value={session.index + 1} max={session.ids.length} label={en.mistakes.progressLabel} /><Card className="flex flex-col gap-4"><h1 className="text-xl font-semibold text-text">{current.question}</h1>{current.options.map((option, index) => <button type="button" key={option} disabled={checked} onClick={() => check(index)} className={`min-h-12 rounded-control border px-4 py-3 text-left ${checked && index === current.correctIndex ? 'border-success bg-success/10' : 'border-line bg-bg hover:border-primary'}`}>{optionLetter(index)}. {option}</button>)}{checked ? <p className="text-sm text-muted">{en.mistakes.correctAnswer}: {current.options[current.correctIndex]}</p> : null}</Card>{checked ? <Button onClick={next}>{session.index === session.ids.length - 1 ? en.mistakes.finish : en.mistakes.next}</Button> : null}</div>;
}

function MistakeCard({ mistake, onRemove }: { mistake: Mistake; onRemove: () => void }) {
  return <Card className="flex flex-col gap-2"><p className="font-semibold text-text">{mistake.question}</p><p className="text-sm text-muted">{en.mistakes.missed(mistake.wrongCount)} · {en.mistakes.lastMissed(formatDate(mistake.lastWrongAt))}</p><Button variant="ghost" onClick={onRemove}>{en.mistakes.remove}</Button></Card>;
}
