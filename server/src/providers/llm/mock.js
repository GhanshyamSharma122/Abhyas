import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.resolve(__dirname, '../../../fixtures');
const quiz = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'quiz.json'), 'utf8'));
const qna = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'qna.json'), 'utf8'));

export function createMockLlm() {
  return {
    async generate({ prompt }) {
      const text = String(prompt ?? '');
      const usage = { prompt_tokens: 0, completion_tokens: 0 };
      if (text.includes('structured learning path of 5 to 7 steps')) {
        const topicMatch = text.match(/^Topic:\s*(.+)$/m);
        const topicLine = topicMatch ? topicMatch[1] : '';
        const isListenTap = /alphabet|letter|phonics|early.?reader|varnamala|akshara|वर्णमाला|अक्षर/i.test(topicLine);
        const fastChanging = /news|current affairs|latest|2025|2026|2027|stock|crypto|election|tax|budget|price|rate|version/i.test(topicLine);
        const steps = [
          { title: 'Core foundations', goal: 'Understand the essential building blocks of this topic.' },
          { title: 'Key patterns', goal: 'Recognise the most common rules and patterns.' },
          { title: 'Worked examples', goal: 'See how the idea applies in everyday situations.' },
          { title: 'Common mistakes', goal: 'Spot and avoid frequent errors.' },
          { title: 'Put it together', goal: 'Apply everything confidently on your own.' },
        ];
        return {
          text: JSON.stringify({
            mode: isListenTap ? 'listen_tap' : 'standard',
            fastChanging,
            steps,
          }),
          usage,
        };
      }
      if (text.includes('listen-and-tap early-reader step')) {
        return {
          text: JSON.stringify({
            lesson: 'Listen carefully to each sound and tap the matching letter below.',
            example: 'Sound "A" matches the letter A as in apple.',
            mcqs: [
              { question: 'Listen and tap the sound you hear.', spokenText: 'A', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'The spoken sound is A.' },
              { question: 'Listen and tap the sound you hear.', spokenText: 'B', options: ['A', 'B', 'C', 'D'], correctIndex: 1, explanation: 'The spoken sound is B.' },
              { question: 'Listen and tap the sound you hear.', spokenText: 'C', options: ['A', 'B', 'C', 'D'], correctIndex: 2, explanation: 'The spoken sound is C.' },
            ],
          }),
          usage,
        };
      }
      if (text.includes('bite-sized lesson step')) {
        return {
          text: JSON.stringify({
            lesson: 'This mock lesson introduces the core concept simply. Every idea rests on a clear foundation: first notice what problem it solves, then connect the main parts together. Practise recalling the key idea in your own words instead of just re-reading.',
            example: 'Think of a recipe: ingredients are your inputs, steps are the rule, and the finished dish is the result.',
            mcqs: [
              { question: 'What is the best first step when learning a new concept?', options: ['Notice the problem it solves', 'Skip to advanced exceptions', 'Memorise without meaning', 'Ignore examples'], correctIndex: 0, explanation: 'Understanding the problem gives context to the rule.' },
              { question: 'Which habit improves recall most?', options: ['Re-reading passively', 'Explaining in your own words', 'Skipping practice', 'Highlighting every line'], correctIndex: 1, explanation: 'Active recall strengthens memory.' },
              { question: 'In the recipe example, what are the steps?', options: ['The rule', 'The final dish', 'The kitchen', 'The timer'], correctIndex: 0, explanation: 'Steps define how inputs become the result.' },
            ],
            explainPrompt: 'In your own words, explain the core idea of this step and give one simple example.',
            benchmarkAnswer: 'To master a concept, first understand the problem it solves, then connect its main parts with an example, and practise active recall by explaining it in your own words.',
            keyPoints: [
              { text: 'Understand the problem the concept solves', weight: 2 },
              { text: 'Explain it in your own words using active recall', weight: 2 },
              { text: 'Include a simple example', weight: 1 },
            ],
          }),
          usage,
        };
      }
      if (text.includes('independent checkable statements')) {
        return { text: JSON.stringify([{ text: 'Mock point', weight: 1 }]), usage };
      }
      if (text.includes('encouraging, specific feedback')) {
        return { text: 'Good attempt. Review the missed points.', usage };
      }
      if (text.includes('viva examiner')) {
        return { text: 'Can you explain that point further?', usage };
      }
      if (text.includes('multiple-choice questions')) {
        const m = text.match(/create exactly (\d+) multiple-choice/);
        const count = m ? Number(m[1]) : 10;
        return { text: JSON.stringify(quiz.slice(0, count)), usage };
      }
      if (text.includes('open-ended short-answer questions')) {
        const m = text.match(/create exactly (\d+) open-ended/);
        const count = m ? Number(m[1]) : 5;
        return { text: JSON.stringify(qna.slice(0, count)), usage };
      }
      return { text: JSON.stringify(quiz.slice(0, 10)), usage };
    },
  };
}
