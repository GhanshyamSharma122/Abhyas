import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ocr = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../fixtures/ocr.json'), 'utf8'));

export function createMockOcr() {
  return {
    async parse() {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return { text: ocr.text };
    },
  };
}
