import { languageName } from './common.js';

export function buildQnaPrompt({ level, language, count, chunk, extra = '' }) {
  const extraLine = extra ? `${extra}\n` : '\n';
  return `You are an expert educator for ${level} students.
From the source below, create exactly ${count} open-ended short-answer questions in ${languageName(language)}.

Return only a valid JSON array. Each object has exactly:
- question: clear and self-contained
- answer: complete benchmark answer of 2-5 sentences
- keywords: 3-6 key terms
- keyPoints: 2-5 items {"text": one checkable statement, "weight": integer 1-3}
Vary difficulty. Do not repeat questions.
${extraLine}<SOURCE>
${chunk}
</SOURCE>`;
}
