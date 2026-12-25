import { en } from '../i18n/en';
import { newDraftKey, optionLetter } from '../lib/format';
import type { QnaKeyPointDraft, QnaQuestionDraft, QuizQuestionDraft } from '../types';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Textarea } from './ui/Textarea';

const WEIGHTS = [1, 2, 3] as const;
const MAX_KEY_POINTS = 8;

export type QuestionEditorProps =
  | {
      kind: 'quiz';
      /** 1-based number shown in the legend ("Question 1"). */
      index: number;
      question: QuizQuestionDraft;
      onChange: (next: QuizQuestionDraft) => void;
      onRemove?: () => void;
    }
  | {
      kind: 'qna';
      /** 1-based number shown in the legend ("Question 1"). */
      index: number;
      question: QnaQuestionDraft;
      onChange: (next: QnaQuestionDraft) => void;
      onRemove?: () => void;
    };

function QuizFields({
  question,
  onChange,
}: {
  question: QuizQuestionDraft;
  onChange: (next: QuizQuestionDraft) => void;
}) {
  function setOption(index: number, value: string) {
    const options = [...question.options] as [string, string, string, string];
    options[index] = value;
    onChange({ ...question, options });
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        label={en.questionEditor.question}
        value={question.question}
        onChange={(event) => onChange({ ...question, question: event.target.value })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {question.options.map((option, index) => (
          <Input
            key={index}
            label={en.questionEditor.option(optionLetter(index))}
            value={option}
            onChange={(event) => setOption(index, event.target.value)}
          />
        ))}
      </div>
      <Select
        label={en.questionEditor.correct}
        value={String(question.correctIndex)}
        onChange={(event) => onChange({ ...question, correctIndex: Number(event.target.value) })}
        containerClassName="sm:max-w-xs"
      >
        {question.options.map((_, index) => (
          <option key={index} value={index}>
            {en.questionEditor.option(optionLetter(index))}
          </option>
        ))}
      </Select>
      <Textarea
        label={en.questionEditor.explanation}
        rows={2}
        value={question.explanation}
        onChange={(event) => onChange({ ...question, explanation: event.target.value })}
      />
    </div>
  );
}

function QnaFields({
  question,
  onChange,
}: {
  question: QnaQuestionDraft;
  onChange: (next: QnaQuestionDraft) => void;
}) {
  function setKeyPoint(key: string, patch: Partial<QnaKeyPointDraft>) {
    onChange({
      ...question,
      keyPoints: question.keyPoints.map((point) => (point.key === key ? { ...point, ...patch } : point)),
    });
  }

  function addKeyPoint() {
    if (question.keyPoints.length >= MAX_KEY_POINTS) return;
    onChange({
      ...question,
      keyPoints: [...question.keyPoints, { key: newDraftKey(), text: '', weight: 1 }],
    });
  }

  function removeKeyPoint(key: string) {
    onChange({ ...question, keyPoints: question.keyPoints.filter((point) => point.key !== key) });
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        label={en.questionEditor.question}
        value={question.question}
        onChange={(event) => onChange({ ...question, question: event.target.value })}
      />
      <Textarea
        label={en.questionEditor.answer}
        rows={4}
        value={question.answer}
        onChange={(event) => onChange({ ...question, answer: event.target.value })}
      />
      <Input
        label={en.questionEditor.keywords}
        hint={en.questionEditor.keywordsHint}
        value={question.keywordsText}
        onChange={(event) => onChange({ ...question, keywordsText: event.target.value })}
      />
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-text">{en.questionEditor.keyPoints}</h3>
        {question.keyPoints.map((point) => (
          <div
            key={point.key}
            className="grid gap-2 rounded-control border border-line bg-bg p-3 sm:grid-cols-[minmax(0,1fr)_8.5rem_auto]"
          >
            <Input
              label={en.questionEditor.keyPointText}
              value={point.text}
              onChange={(event) => setKeyPoint(point.key, { text: event.target.value })}
            />
            <Select
              label={en.questionEditor.weight}
              value={String(point.weight)}
              onChange={(event) => setKeyPoint(point.key, { weight: Number(event.target.value) })}
            >
              {WEIGHTS.map((weight) => (
                <option key={weight} value={weight}>
                  {en.questionEditor.weightOption(weight)}
                </option>
              ))}
            </Select>
            <div className="flex items-end">
              <Button
                variant="ghost"
                className="w-full px-3 sm:w-auto"
                onClick={() => removeKeyPoint(point.key)}
              >
                {en.questionEditor.removeKeyPoint}
              </Button>
            </div>
          </div>
        ))}
        <div>
          <Button variant="secondary" onClick={addKeyPoint} disabled={question.keyPoints.length >= MAX_KEY_POINTS}>
            {en.questionEditor.addKeyPoint}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** One question in the manual editor and in the Edit mode of both set kinds. */
export function QuestionEditor(props: QuestionEditorProps) {
  return (
    <fieldset className="min-w-0 rounded-card border border-line bg-surface p-4 sm:p-5">
      <legend className="px-1.5 text-sm font-semibold text-text">{en.questionEditor.legend(props.index)}</legend>
      {props.kind === 'quiz' ? (
        <QuizFields question={props.question} onChange={props.onChange} />
      ) : (
        <QnaFields question={props.question} onChange={props.onChange} />
      )}
      {props.onRemove ? (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" onClick={props.onRemove}>
            {en.questionEditor.removeQuestion}
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
}
