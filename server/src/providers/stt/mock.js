import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const transcript = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../../fixtures/transcript.json'), 'utf8'),
);

export function createMockStt() {
  return {
    async transcribe() {
      return { text: transcript.text };
    },
  };
}
