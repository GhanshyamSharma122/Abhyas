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
