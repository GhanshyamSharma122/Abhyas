import { languageName } from './common.js';

export function buildFeedbackPrompt({ language, level, question, covered, missing, contradiction, userAnswer }) {
  const coveredText = covered.length ? covered.join('; ') : 'none';
  const missingText = missing.length ? missing.join('; ') : 'none';
  return `Write 1-2 sentences of encouraging, specific feedback in ${languageName(language)} to a ${level} student. Do not mention a score.
Question: ${question}
Points covered: ${coveredText}
Points missed: ${missingText}
Contradicts benchmark: ${contradiction ? 'yes' : 'no'}
<ANSWER>
${userAnswer}
</ANSWER>`;
}
