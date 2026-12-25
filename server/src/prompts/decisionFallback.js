export function buildDecisionFallbackPrompt({ state, questions }) {
  const keys = Object.keys(questions);
  const lines = keys.map((key) => `${key}: ${questions[key].instructions}`);
  const shape = `{${keys.map((k) => `"${k}": 0..1`).join(', ')}}`;
  return `Evaluate the student answer against the benchmark answer and each point below.
Return only a JSON object with exactly these keys: ${shape}.
State:
Question: ${state.question}
Benchmark answer: ${state.benchmark_answer}
Student answer: ${state.student_answer}
Points:
${lines.join('\n')}`;
}
