import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const silence = fs.readFileSync(path.resolve(__dirname, '../../../fixtures/silence.wav'));

export function createMockTts() {
  return {
    async speak() {
      return silence;
    },
  };
}
