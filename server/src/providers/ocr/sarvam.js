import fs from 'node:fs';
import { SarvamAIClient } from 'sarvamai';
import { env } from '../../config/env.js';
import { emptyError, fromSdkError } from '../errors.js';

const TERMINAL = new Set(['completed', 'partially_completed', 'failed', 'rejected']);
const POLL_MS = 5000;
const MAX_WAIT_MS = 3 * 60 * 1000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createSarvamOcr() {
  return {
    async parse({ filePath, contentType, language }) {
      const client = new SarvamAIClient({ apiSubscriptionKey: env.SARVAM_API_KEY });
      try {
        const stream = fs.createReadStream(filePath);
        const started = await client.docAi.parse({
          file: [stream],
          language,
          content_type: contentType,
          output_format: 'md',
        });
        const jobId = started?.job_id;
        if (!jobId) throw emptyError();

        const deadline = Date.now() + MAX_WAIT_MS;
        let status = started.status ?? 'pending';
        while (!TERMINAL.has(status)) {
          if (Date.now() >= deadline) {
            const err = new Error('OCR timed out');
            err.retryable = true;
            throw err;
          }
          await sleep(POLL_MS);
          const st = await client.docAi.getStatus(jobId);
          status = st?.status ?? 'pending';
        }
        if (status === 'failed' || status === 'rejected') {
          const err = new Error(`OCR ${status}`);
          err.status = 502;
          throw err;
        }

        const result = await client.docAi.getResults(jobId);
        const lines = [];
        for (const doc of result?.documents ?? []) {
          for (const page of doc?.pages ?? []) {
            for (const block of page?.blocks ?? []) {
              if (block?.text) lines.push(String(block.text));
            }
          }
        }
        const text = lines.join('\n').trim();
        if (!text) return { text: '' };
        return { text };
      } catch (err) {
        throw err?.retryable || err?.status ? err : fromSdkError(err);
      }
    },
  };
}
