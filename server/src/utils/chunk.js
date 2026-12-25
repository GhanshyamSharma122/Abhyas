import { LIMITS, CHARS_PER_CHUNK, SENTENCES_PER_CHUNK } from '../config/constants.js';
import { normalize, sentences } from './sentences.js';

const MAX_CHUNK_CHARS = 12_000;

export function truncateChunk(chunk) {
  if (chunk.length <= MAX_CHUNK_CHARS) return chunk;
  const head = chunk.slice(0, MAX_CHUNK_CHARS);
  const lastEnd = Math.max(...['.', '!', '?', '।'].map((c) => head.lastIndexOf(c)));
  if (lastEnd > 0) return head.slice(0, lastEnd + 1).trim();
  return head.trim();
}

// §12.2 text preparation for text/PDF sources.
export function chunkCount(chars, sentenceCount) {
  return Math.max(1, Math.ceil(chars / CHARS_PER_CHUNK), Math.ceil(sentenceCount / SENTENCES_PER_CHUNK));
}

export function textPlan(type, count, text) {
  const lim = LIMITS[type];
  const norm = normalize(text);
  const sents = sentences(norm);
  const chars = norm.length;
  const cc = chunkCount(chars, sents.length);
  const batches = Math.min(lim.maxBatches, Math.ceil(count / lim.batch), cc);
  const perBatch = Math.min(lim.batch, Math.ceil(count / batches));
  let chunks;
  if (sents.length <= batches) {
    chunks = [...sents];
  } else {
    const group = Math.ceil(sents.length / batches);
    chunks = [];
    for (let i = 0; i < sents.length; i += group) {
      chunks.push(sents.slice(i, i + group).join(' '));
    }
  }
  chunks = chunks.map(truncateChunk);
  const target = Math.min(count, chunks.length * perBatch);
  return { batches, perBatch, chunks, chunkSizes: chunks.map((c) => sentences(c).length), target };
}

export function topicPlan(type, count, topic) {
  const lim = LIMITS[type];
  const batches = Math.min(lim.maxBatches, Math.ceil(count / lim.batch));
  const perBatch = Math.min(lim.batch, Math.ceil(count / batches));
  const chunks = Array.from({ length: batches }, () => topic);
  return { batches, perBatch, chunks, chunkSizes: chunks.map(() => 1), target: count };
}
