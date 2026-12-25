import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/http';
import { getQuiz } from '../api/quizzes';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Spinner } from '../components/ui/Spinner';
import { en } from '../i18n/en';
import { formatDate, optionLetter } from '../lib/format';

/** Plan §19: quiz detail and its answer-reveal state. */
export function QuizDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showAnswers, setShowAnswers] = useState(false);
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
    </div>
  );
}
