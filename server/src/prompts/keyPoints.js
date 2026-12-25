import { languageName } from './common.js';

export function buildKeyPointsPrompt({ language, question, answer }) {
  return `Break the benchmark answer to this question into 2-5 independent checkable statements in ${languageName(language)}.
Return only a JSON array of {"text": string, "weight": 1|2|3}. Weight 3 means essential.
Question: ${question}
<BENCHMARK>
${answer}
</BENCHMARK>`;
}
