import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearMistakesSession,
  clearQuizSession,
  clearUserSessions,
  createMistakesSession,
  createQuizSession,
  isOptionOrder,
  isValidMistakesSession,
  isValidQuizSession,
  loadMistakesSession,
  loadQuizSession,
  mistakesSessionKey,
  quizSessionKey,
  readJson,
  removeKey,
  saveMistakesSession,
  saveQuizSession,
  writeJson,
} from './storage';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

let store: MemoryStorage;

beforeEach(() => {
  store = new MemoryStorage();
  vi.stubGlobal('localStorage', store);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const questions = [
  { id: 'q1', options: ['a', 'b', 'c', 'd'] },
  { id: 'q2', options: ['a', 'b', 'c', 'd'] },
  { id: 'q3', options: ['a', 'b', 'c', 'd'] },
];
const ids = questions.map((q) => q.id);

describe('quiz sessions', () => {
  it('creates a valid shuffled session with one option order per question', () => {
    const session = createQuizSession(questions);
    expect(isValidQuizSession(session, ids)).toBe(true);
    expect(session.v).toBe(1);
    expect(session.questionOrder).toHaveLength(3);
    expect([...session.questionOrder].sort()).toEqual([...ids].sort());
    expect(session.optionOrders).toHaveLength(3);
    for (const order of session.optionOrders) {
      expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    }
    expect(session.index).toBe(0);
    expect(session.answers).toEqual([null, null, null]);
    expect(session.checked).toEqual([false, false, false]);
  });

  it('saves, loads and clears a session under the user and quiz key', () => {
    const session = createQuizSession(questions);
    session.index = 1;
    session.answers[0] = 2;
    saveQuizSession('u1', 'quiz1', session);
    expect(store.getItem(quizSessionKey('u1', 'quiz1'))).toContain('"v":1');
    expect(loadQuizSession('u1', 'quiz1', ids)).toEqual(session);
    clearQuizSession('u1', 'quiz1');
    expect(loadQuizSession('u1', 'quiz1', ids)).toBeNull();
  });

  it('discards a session with a different version', () => {
    store.setItem(quizSessionKey('u1', 'quiz1'), JSON.stringify({ ...createQuizSession(questions), v: 2 }));
    expect(loadQuizSession('u1', 'quiz1', ids)).toBeNull();
    expect(store.getItem(quizSessionKey('u1', 'quiz1'))).toBeNull();
  });

  it('discards a session whose question ids no longer exist', () => {
    const session = createQuizSession(questions);
    saveQuizSession('u1', 'quiz1', session);
    expect(loadQuizSession('u1', 'quiz1', ['q1', 'q2'])).toBeNull();
    expect(store.getItem(quizSessionKey('u1', 'quiz1'))).toBeNull();
  });

  it('discards malformed sessions', () => {
    const base = createQuizSession(questions);
    expect(isValidQuizSession(null, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, questionOrder: ['q1', 'q1', 'q2'] }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, optionOrders: [[0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3]] }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, optionOrders: [[0, 1, 2, 0], [0, 1, 2, 3], [0, 1, 2, 3]] }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, index: 3 }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, index: -1 }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, answers: [1, 4, null] }, ids)).toBe(false);
    expect(isValidQuizSession({ ...base, checked: [true, 'yes', false] }, ids)).toBe(false);
    expect(isValidQuizSession(base, [])).toBe(false);
  });

  it('isOptionOrder accepts only permutations of 0..3', () => {
    expect(isOptionOrder([3, 1, 0, 2])).toBe(true);
    expect(isOptionOrder([0, 0, 1, 2])).toBe(false);
    expect(isOptionOrder([0, 1, 2])).toBe(false);
    expect(isOptionOrder([0, 1, 2, 4])).toBe(false);
    expect(isOptionOrder('0123')).toBe(false);
  });
});

describe('mistakes sessions', () => {
  const open = new Set(['m1', 'm2', 'm3']);

  it('creates, saves and loads a shuffled session', () => {
    const session = createMistakesSession(['m1', 'm2', 'm3']);
    expect(isValidMistakesSession(session, open)).toBe(true);
    expect([...session.ids].sort()).toEqual(['m1', 'm2', 'm3']);
    saveMistakesSession('u1', session);
    expect(loadMistakesSession('u1', open)).toEqual(session);
    clearMistakesSession('u1');
    expect(loadMistakesSession('u1', open)).toBeNull();
  });

  it('still resumes after answered mistakes were mastered and are no longer open', () => {
    const session = { v: 1 as const, ids: ['m1', 'm2', 'm3'], index: 2 };
    saveMistakesSession('u1', session);
    // m1 and m2 were answered correctly and removed; only the remaining m3 must exist.
    expect(loadMistakesSession('u1', new Set(['m3']))).toEqual(session);
  });

  it('discards a session when a remaining mistake is gone or the shape is invalid', () => {
    const remainingGone = { v: 1, ids: ['m1', 'm2', 'm3'], index: 1 };
    expect(isValidMistakesSession(remainingGone, new Set(['m1', 'm2']))).toBe(false);
    expect(isValidMistakesSession({ v: 2, ids: ['m1'], index: 0 }, open)).toBe(false);
    expect(isValidMistakesSession({ v: 1, ids: [], index: 0 }, open)).toBe(false);
    expect(isValidMistakesSession({ v: 1, ids: ['m1', 'm1'], index: 0 }, open)).toBe(false);
    expect(isValidMistakesSession({ v: 1, ids: ['m1'], index: 1 }, open)).toBe(false);
    expect(isValidMistakesSession({ v: 1, ids: ['m1'], index: 0 }, open)).toBe(true);

    store.setItem(mistakesSessionKey('u1'), JSON.stringify(remainingGone));
    expect(loadMistakesSession('u1', new Set(['m1', 'm2']))).toBeNull();
    expect(store.getItem(mistakesSessionKey('u1'))).toBeNull();
  });
});

describe('storage helpers', () => {
  it('readJson returns null for missing or corrupt values and writeJson round-trips', () => {
    expect(readJson('missing')).toBeNull();
    store.setItem('bad', '{not json');
    expect(readJson('bad')).toBeNull();
    writeJson('good', { a: 1 });
    expect(readJson<{ a: number }>('good')).toEqual({ a: 1 });
    removeKey('good');
    expect(readJson('good')).toBeNull();
  });

  it('clearUserSessions removes only that user keys', () => {
    store.setItem('abhyas:u1:quiz:q1', '{}');
    store.setItem('abhyas:u1:mistakes', '{}');
    store.setItem('abhyas:u2:quiz:q1', '{}');
    store.setItem('other', 'keep');
    clearUserSessions('u1');
    expect(store.getItem('abhyas:u1:quiz:q1')).toBeNull();
    expect(store.getItem('abhyas:u1:mistakes')).toBeNull();
    expect(store.getItem('abhyas:u2:quiz:q1')).toBe('{}');
    expect(store.getItem('other')).toBe('keep');
  });

  it('works when localStorage is unavailable or throws', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(readJson('anything')).toBeNull();
    expect(() => writeJson('anything', { a: 1 })).not.toThrow();
    expect(() => clearUserSessions('u1')).not.toThrow();

    const throwing = {
      get length(): number {
        return 1;
      },
      key: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    vi.stubGlobal('localStorage', throwing);
    expect(() => clearUserSessions('u1')).not.toThrow();
  });
});
