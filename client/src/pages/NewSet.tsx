import { CreateSetForm } from '../components/CreateSetForm';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';

/** Plan §19: /quizzes/new and /qna/new — heading and the shared CreateSetForm. */
export function NewSet({ kind }: { kind: 'quiz' | 'qna' }) {
  const { user } = useAuth();
  const defaultLanguage = user?.settings.language ?? 'en-IN';

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-text">{kind === 'quiz' ? en.newSet.quizTitle : en.newSet.qnaTitle}</h1>
      <CreateSetForm key={kind} kind={kind} defaultLanguage={defaultLanguage} />
    </div>
  );
}
