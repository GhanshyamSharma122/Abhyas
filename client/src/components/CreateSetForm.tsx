import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ApiError, errorText } from '../api/http';
import { createQnaSet, createQnaSetFromPdf } from '../api/qnaSets';
import { createQuiz, createQuizFromPdf } from '../api/quizzes';
import { en } from '../i18n/en';
import { cx, newDraftKey, parseKeywords } from '../lib/format';
import type {
  CreateQnaPayload,
  CreateQuizPayload,
  GenerationJob,
  Language,
  QnaQuestionDraft,
  QnaQuestionInput,
  QuizQuestionDraft,
  QuizQuestionInput,
} from '../types';
import { JobProgress } from './JobProgress';
import { QuestionEditor } from './QuestionEditor';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Tabs } from './ui/Tabs';
import type { TabItem } from './ui/Tabs';
import { Textarea } from './ui/Textarea';

type SourceTab = 'topic' | 'text' | 'pdf' | 'json' | 'manual';

const MAX_MANUAL = 100;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_TEXT_CHARS = 100000;

const SOURCE_TABS: readonly TabItem<SourceTab>[] = [
  { value: 'topic', label: en.newSet.tabs.topic },
  { value: 'text', label: en.newSet.tabs.text },
  { value: 'pdf', label: en.newSet.tabs.pdf },
  { value: 'json', label: en.newSet.tabs.json },
  { value: 'manual', label: en.newSet.tabs.manual },
];

function blankQuizDraft(): QuizQuestionDraft {
  return { key: newDraftKey(), question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' };
}

function blankQnaDraft(): QnaQuestionDraft {
  return { key: newDraftKey(), question: '', answer: '', keywordsText: '', keyPoints: [] };
}

type BaseFields = { title: string; subject: string; level?: string; language: Language };

export type CreateSetFormProps = {
  kind: 'quiz' | 'qna';
  /** User's default language from settings. */
  defaultLanguage: Language;
};

/**
 * New set form (plan §19): Title, Subject, Level, Language and the source tabs
 * Topic (default), Text, PDF, JSON and Manual. A direct 201 goes to the new
 * set; a 202 switches to JobProgress. Inputs stay filled after an error.
 */
export function CreateSetForm({ kind, defaultLanguage }: CreateSetFormProps) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const panelBaseId = useId();
  const pdfInputId = useId();
  const maxCount = kind === 'quiz' ? 100 : 50;
  const kindKey = kind === 'quiz' ? 'quizzes' : 'qnaSets';

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState('');
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const [sourceTab, setSourceTab] = useState<SourceTab>('topic');
  const [topic, setTopic] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [count, setCount] = useState(kind === 'quiz' ? '10' : '5');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [quizDrafts, setQuizDrafts] = useState<QuizQuestionDraft[]>(() =>
    kind === 'quiz' ? [blankQuizDraft()] : [],
  );
  const [qnaDrafts, setQnaDrafts] = useState<QnaQuestionDraft[]>(() => (kind === 'qna' ? [blankQnaDraft()] : []));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);

  function handleJobDone(job: GenerationJob) {
    const setId = job.result?.setId;
    void qc.invalidateQueries({ queryKey: [kindKey] });
    void qc.invalidateQueries({ queryKey: ['stats'] });
    if (setId) navigate(kind === 'quiz' ? `/quizzes/${setId}` : `/qna/${setId}`);
    else setJobId(null);
  }

  if (jobId) {
    return <JobProgress jobId={jobId} onDone={handleJobDone} onBack={() => setJobId(null)} />;
  }

  const draftCount = kind === 'quiz' ? quizDrafts.length : qnaDrafts.length;

  function handleTabChange(value: SourceTab) {
    setSourceTab(value);
    setErrors({});
    setFormError(null);
  }

  function updateQuizDraft(index: number, next: QuizQuestionDraft) {
    setQuizDrafts((drafts) => drafts.map((draft, i) => (i === index ? next : draft)));
  }

  function updateQnaDraft(index: number, next: QnaQuestionDraft) {
    setQnaDrafts((drafts) => drafts.map((draft, i) => (i === index ? next : draft)));
  }

  function removeDraft(index: number) {
    setErrors({});
    if (kind === 'quiz') {
      setQuizDrafts((drafts) => (drafts.length > 1 ? drafts.filter((_, i) => i !== index) : drafts));
    } else {
      setQnaDrafts((drafts) => (drafts.length > 1 ? drafts.filter((_, i) => i !== index) : drafts));
    }
  }

  function addDraft() {
    setErrors({});
    if (kind === 'quiz') {
      setQuizDrafts((drafts) => (drafts.length >= MAX_MANUAL ? drafts : [...drafts, blankQuizDraft()]));
    } else {
      setQnaDrafts((drafts) => (drafts.length >= MAX_MANUAL ? drafts : [...drafts, blankQnaDraft()]));
    }
  }

  function parseCount(): number | null {
    const raw = count.trim();
    if (!/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return value >= 1 && value <= maxCount ? value : null;
  }

  function parseJsonQuestions(text: string): (QuizQuestionInput | QnaQuestionInput)[] | null {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      return null;
    }
    let list: unknown = parsed;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      list = (parsed as { questions?: unknown }).questions;
    }
    if (!Array.isArray(list) || list.length === 0) return null;
    return list as (QuizQuestionInput | QnaQuestionInput)[];
  }

  function applyServerError(err: unknown) {
    if (!(err instanceof ApiError) || err.details.length === 0) {
      setFormError(errorText(err));
      return;
    }
    const next: Record<string, string> = {};
    let other: string | null = null;
    for (const detail of err.details) {
      switch (detail.field) {
        case 'title':
        case 'subject':
        case 'level':
          next[detail.field] = detail.message;
          break;
        case 'count':
          next.count = detail.message;
          break;
        case 'source.topic':
          next.topic = detail.message;
          break;
        case 'source.text':
          next.text = detail.message;
          break;
        case 'file':
          next.pdf = detail.message;
          break;
        default:
          if (other === null) other = detail.message;
      }
    }
    if (Object.keys(next).length === 0) {
      setFormError(other ?? err.message);
    } else {
      setErrors(next);
      if (other) setFormError(other);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    const trimmedSubject = subject.trim();
    const trimmedLevel = level.trim();
    if (!trimmedTitle) nextErrors.title = en.common.requiredField;
    if (!trimmedSubject) nextErrors.subject = en.common.requiredField;

    const countNumber = parseCount();
    let jsonQuestions: (QuizQuestionInput | QnaQuestionInput)[] | null = null;
    let manualQuestions: (QuizQuestionInput | QnaQuestionInput)[] | null = null;

    if (sourceTab === 'topic') {
      if (topic.trim().length < 3) nextErrors.topic = en.newSet.topicTooShort;
      if (countNumber === null) nextErrors.count = en.newSet.questionLimit(maxCount);
    } else if (sourceTab === 'text') {
      const length = sourceText.trim().length;
      if (length < 100) nextErrors.text = en.newSet.textTooShort;
      else if (length > MAX_TEXT_CHARS) nextErrors.text = en.newSet.textTooLong;
      if (countNumber === null) nextErrors.count = en.newSet.questionLimit(maxCount);
    } else if (sourceTab === 'pdf') {
      if (!pdfFile) nextErrors.pdf = en.newSet.pdfRequired;
      else if (pdfFile.size > MAX_PDF_BYTES) nextErrors.pdf = en.newSet.pdfTooLarge;
      if (countNumber === null) nextErrors.count = en.newSet.questionLimit(maxCount);
    } else if (sourceTab === 'json') {
      jsonQuestions = parseJsonQuestions(jsonText);
      if (!jsonQuestions) nextErrors.json = en.newSet.jsonInvalid;
    } else if (kind === 'quiz') {
      if (quizDrafts.some((draft) => !draft.question.trim() || draft.options.some((option) => !option.trim()))) {
        nextErrors.manual = en.newSet.manualQuizIncomplete;
      } else if (
        quizDrafts.some(
          (draft) => new Set(draft.options.map((option) => option.trim().toLowerCase())).size !== 4,
        )
      ) {
        nextErrors.manual = en.newSet.manualQuizOptionsUnique;
      } else {
        manualQuestions = quizDrafts.map(
          (draft): QuizQuestionInput => ({
            question: draft.question.trim(),
            options: draft.options.map((option) => option.trim()),
            correctIndex: draft.correctIndex,
            explanation: draft.explanation.trim(),
          }),
        );
      }
    } else {
      if (qnaDrafts.some((draft) => !draft.question.trim() || !draft.answer.trim())) {
        nextErrors.manual = en.newSet.manualQnaIncomplete;
      } else {
        const converted: QnaQuestionInput[] = [];
        for (const draft of qnaDrafts) {
          const keywords = parseKeywords(draft.keywordsText);
          const keyPoints = draft.keyPoints
            .filter((point) => point.text.trim())
            .map((point) => ({ text: point.text.trim(), weight: point.weight }));
          if (keywords.length > 10) {
            nextErrors.manual = en.newSet.keywordsTooMany;
            break;
          }
          if (keyPoints.length > 8) {
            nextErrors.manual = en.newSet.keyPointsTooMany;
            break;
          }
          converted.push({
            question: draft.question.trim(),
            answer: draft.answer.trim(),
            keywords,
            keyPoints,
          });
        }
        if (!nextErrors.manual) manualQuestions = converted;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setSubmitting(true);

    try {
      if (sourceTab === 'pdf' && pdfFile) {
        const fields = {
          title: trimmedTitle,
          subject: trimmedSubject,
          level: trimmedLevel || 'college',
          language,
          count: countNumber as number,
          file: pdfFile,
        };
        const out = kind === 'quiz' ? await createQuizFromPdf(fields) : await createQnaSetFromPdf(fields);
        setJobId(out.jobId);
        return;
      }

      const base: BaseFields = { title: trimmedTitle, subject: trimmedSubject, language };
      if (trimmedLevel) base.level = trimmedLevel;

      let result: { status: 'created'; id: string } | { status: 'queued'; jobId: string };
      if (kind === 'quiz') {
        let payload: CreateQuizPayload;
        if (sourceTab === 'topic') {
          payload = { ...base, count: countNumber as number, source: { type: 'topic', topic: topic.trim() } };
        } else if (sourceTab === 'text') {
          payload = { ...base, count: countNumber as number, source: { type: 'text', text: sourceText.trim() } };
        } else if (sourceTab === 'json') {
          payload = { ...base, source: { type: 'json', questions: jsonQuestions as QuizQuestionInput[] } };
        } else {
          payload = { ...base, source: { type: 'manual', questions: manualQuestions as QuizQuestionInput[] } };
        }
        const out = await createQuiz(payload);
        result = out.status === 'created' ? { status: 'created', id: out.set.id } : { status: 'queued', jobId: out.jobId };
      } else {
        let payload: CreateQnaPayload;
        if (sourceTab === 'topic') {
          payload = { ...base, count: countNumber as number, source: { type: 'topic', topic: topic.trim() } };
        } else if (sourceTab === 'text') {
          payload = { ...base, count: countNumber as number, source: { type: 'text', text: sourceText.trim() } };
        } else if (sourceTab === 'json') {
          payload = { ...base, source: { type: 'json', questions: jsonQuestions as QnaQuestionInput[] } };
        } else {
          payload = { ...base, source: { type: 'manual', questions: manualQuestions as QnaQuestionInput[] } };
        }
        const out = await createQnaSet(payload);
        result = out.status === 'created' ? { status: 'created', id: out.set.id } : { status: 'queued', jobId: out.jobId };
      }

      if (result.status === 'queued') {
        setJobId(result.jobId);
        return;
      }
      void qc.invalidateQueries({ queryKey: [kindKey] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
      navigate(kind === 'quiz' ? `/quizzes/${result.id}` : `/qna/${result.id}`);
    } catch (err) {
      applyServerError(err);
    } finally {
      setSubmitting(false);
    }
  }

  const countInput = (
    <Input
      label={en.newSet.count}
      type="number"
      inputMode="numeric"
      min={1}
      max={maxCount}
      step={1}
      value={count}
      onChange={(event) => setCount(event.target.value)}
      error={errors.count}
      hint={sourceTab === 'text' || sourceTab === 'pdf' ? en.newSet.countHint : undefined}
    />
  );

  let panel: ReactNode;
  if (sourceTab === 'topic') {
    panel = (
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <Input
          label={en.newSet.topicLabel}
          placeholder={en.newSet.topicPlaceholder}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          error={errors.topic}
          maxLength={300}
        />
        {countInput}
      </div>
    );
  } else if (sourceTab === 'text') {
    panel = (
      <div className="flex flex-col gap-4">
        <Textarea
          label={en.newSet.textLabel}
          rows={8}
          value={sourceText}
          onChange={(event) => setSourceText(event.target.value)}
          error={errors.text}
        />
        <div className="sm:max-w-[10rem]">{countInput}</div>
      </div>
    );
  } else if (sourceTab === 'pdf') {
    panel = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={pdfInputId} className="text-sm font-semibold text-text">
            {en.newSet.pdfLabel}
          </label>
          <input
            id={pdfInputId}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setPdfFile(event.target.files?.[0] ?? null)}
            aria-invalid={errors.pdf ? true : undefined}
            aria-describedby={errors.pdf ? `${pdfInputId}-error` : undefined}
            className={cx(
              'min-h-12 w-full rounded-control border bg-surface px-3.5 py-2.5 text-base text-text file:mr-3 file:min-h-9 file:rounded-control file:border file:border-line-strong file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-text',
              errors.pdf ? 'border-danger bg-danger-soft/30' : 'border-line-strong',
            )}
          />
          <p className="text-sm text-muted">{en.newSet.pdfHint}</p>
          {errors.pdf ? (
            <p id={`${pdfInputId}-error`} className="text-sm text-danger">
              {errors.pdf}
            </p>
          ) : null}
        </div>
        <div className="sm:max-w-[10rem]">{countInput}</div>
      </div>
    );
  } else if (sourceTab === 'json') {
    panel = (
      <Textarea
        label={en.newSet.jsonLabel}
        hint={en.newSet.jsonHint}
        rows={10}
        className="font-mono text-sm"
        spellCheck={false}
        value={jsonText}
        onChange={(event) => setJsonText(event.target.value)}
        error={errors.json}
      />
    );
  } else {
    panel = (
      <div className="flex flex-col gap-4">
        {kind === 'quiz'
          ? quizDrafts.map((draft, index) => (
              <QuestionEditor
                key={draft.key}
                kind="quiz"
                index={index + 1}
                question={draft}
                onChange={(next) => updateQuizDraft(index, next)}
                onRemove={quizDrafts.length > 1 ? () => removeDraft(index) : undefined}
              />
            ))
          : qnaDrafts.map((draft, index) => (
              <QuestionEditor
                key={draft.key}
                kind="qna"
                index={index + 1}
                question={draft}
                onChange={(next) => updateQnaDraft(index, next)}
                onRemove={qnaDrafts.length > 1 ? () => removeDraft(index) : undefined}
              />
            ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={addDraft} disabled={draftCount >= MAX_MANUAL}>
            {en.questionEditor.addQuestion}
          </Button>
          {draftCount >= MAX_MANUAL ? (
            <span className="text-sm text-muted">{en.newSet.manualLimit(MAX_MANUAL)}</span>
          ) : null}
        </div>
        {errors.manual ? (
          <p role="alert" className="text-sm text-danger">
            {errors.manual}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          containerClassName="sm:col-span-2"
          label={en.newSet.title}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          error={errors.title}
          maxLength={120}
        />
        <Input
          label={en.newSet.subject}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          error={errors.subject}
          maxLength={60}
        />
        <Input
          label={en.newSet.level}
          placeholder={en.newSet.levelPlaceholder}
          value={level}
          onChange={(event) => setLevel(event.target.value)}
          error={errors.level}
          maxLength={60}
        />
        <Select
          label={en.newSet.language}
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
          containerClassName="sm:max-w-xs"
        >
          <option value="en-IN">{en.languages['en-IN']}</option>
          <option value="hi-IN">{en.languages['hi-IN']}</option>
          <option value="bn-IN">{en.languages['bn-IN']}</option>
          <option value="gu-IN">{en.languages['gu-IN']}</option>
          <option value="kn-IN">{en.languages['kn-IN']}</option>
          <option value="ml-IN">{en.languages['ml-IN']}</option>
          <option value="mr-IN">{en.languages['mr-IN']}</option>
          <option value="od-IN">{en.languages['od-IN']}</option>
          <option value="pa-IN">{en.languages['pa-IN']}</option>
          <option value="ta-IN">{en.languages['ta-IN']}</option>
          <option value="te-IN">{en.languages['te-IN']}</option>
          <option value="as-IN">{en.languages['as-IN']}</option>
          <option value="ur-IN">{en.languages['ur-IN']}</option>
          <option value="ne-IN">{en.languages['ne-IN']}</option>
          <option value="kok-IN">{en.languages['kok-IN']}</option>
          <option value="ks-IN">{en.languages['ks-IN']}</option>
          <option value="sd-IN">{en.languages['sd-IN']}</option>
          <option value="sa-IN">{en.languages['sa-IN']}</option>
          <option value="sat-IN">{en.languages['sat-IN']}</option>
          <option value="mni-IN">{en.languages['mni-IN']}</option>
          <option value="brx-IN">{en.languages['brx-IN']}</option>
          <option value="mai-IN">{en.languages['mai-IN']}</option>
          <option value="doi-IN">{en.languages['doi-IN']}</option>
        </Select>
      </div>

      <div className="flex flex-col gap-3">
        <Tabs
          items={SOURCE_TABS}
          value={sourceTab}
          onChange={handleTabChange}
          label={en.newSet.tabsLabel}
          idBase={panelBaseId}
        />
        <div
          id={`${panelBaseId}-panel-${sourceTab}`}
          role="tabpanel"
          aria-labelledby={`${panelBaseId}-tab-${sourceTab}`}
          className="rounded-card border border-line bg-surface p-3 sm:p-4"
        >
          {panel}
        </div>
      </div>

      {formError ? (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" loading={submitting} className="w-full sm:w-auto">
          {en.newSet.create}
        </Button>
      </div>
    </form>
  );
}
