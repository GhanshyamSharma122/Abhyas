import { createHash } from 'node:crypto';
import { normalize } from './sentences.js';

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function questionHash(question) {
  return sha256(normalize(question).normalize('NFKC').toLowerCase());
}
