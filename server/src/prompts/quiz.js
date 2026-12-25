import { languageName } from './common.js';

export function buildQuizPrompt({ level, language, count, chunk, extra = '', isTopic = false, difficulty = 'mixed' }) {
  const difficultyRule =
    isTopic && difficulty !== 'mixed'
      ? `3. Difficulty: every question must be ${difficulty}.`
      : '3. Difficulty mix of easy : medium : hard about 2 : 3 : 4.';
  const source = isTopic
    ? `Topic: ${chunk}. Difficulty: ${difficulty}. Use only well-established facts.`
    : chunk;
  const extraLine = extra ? `${extra}\n` : '\n';
  return `You are an expert MCQ generator for ${level} students.
From the source below, create exactly ${count} multiple-choice questions in ${languageName(language)}.

Requirements:
1. Output only a valid JSON array, with no prose or markdown.
2. Each object has exactly: question, options (4 distinct strings), correctIndex (integer 0-3), explanation (1-2 sentences).
${difficultyRule}
4. Do not repeat questions or facts.
5. Keep all four options similar in length, detail and grammar. The correct one must not be systematically longest. Spread correctIndex evenly. Distractors must be plausible.
6. Do not use "All of the above" or "None of the above".
7. Escape all strings; no raw line breaks or trailing commas.
${extraLine}<SOURCE>
${source}
</SOURCE>`;
}
