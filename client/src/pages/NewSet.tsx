import { CreateSetForm } from '../components/CreateSetForm';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';

/** /quizzes/new and /qna/new — focused heading and CreateSetForm. */
export function NewSet({ kind }: { kind: 'quiz' | 'qna' }) {
  const { user } = useAuth();
  const defaultLanguage = user?.settings.language ?? 'en-IN';

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
        {kind === 'quiz' ? en.newSet.quizTitle : en.newSet.qnaTitle}
      </h1>
      <CreateSetForm key={kind} kind={kind} defaultLanguage={defaultLanguage} />
    </div>
  );
}
