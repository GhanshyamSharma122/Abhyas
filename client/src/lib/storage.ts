import { shuffle } from './shuffle';

export const STORAGE_PREFIX = 'abhyas:';

export type QuizSession = {
  v: 1;
  /** Question ids in the order shown to the student. */
  questionOrder: string[];
  /** For each question position: display option index -> original option index. */
  optionOrders: number[][];
  /** Current position in questionOrder. */
  index: number;
  /** Selected display option index per question position (null = no selection). */
  answers: (number | null)[];
  /** Whether the answer was checked, per question position. */
  checked: boolean[];
};

export type MistakesSession = {
  v: 1;
  ids: string[];
  index: number;
};

function getStorage(): Storage | null {
  try {
    const store = (globalThis as { localStorage?: Storage }).localStorage;
    return store ?? null;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string): T | null {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the app still works without saved sessions.
  }
}

export function removeKey(key: string): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // ignore
  }
}

export function quizSessionKey(userId: string, quizId: string): string {
  return `${STORAGE_PREFIX}${userId}:quiz:${quizId}`;
}

export function mistakesSessionKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}:mistakes`;
}

/** Remove every saved session that belongs to this user (used on log out). */
export function clearUserSessions(userId: string): void {
  const store = getStorage();
  if (!store) return;
  const prefix = `${STORAGE_PREFIX}${userId}:`;
  try {
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // ignore
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True when value is a permutation of [0, 1, 2, 3]. */
export function isOptionOrder(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length !== 4) return false;
  const seen = new Set<number>();
  for (const item of value) {
    if (!Number.isInteger(item) || item < 0 || item > 3 || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

export function isValidQuizSession(
  raw: unknown,
  validQuestionIds: readonly string[],
): raw is QuizSession {
  if (!isRecord(raw) || raw.v !== 1) return false;
  const { questionOrder, optionOrders, index, answers, checked } = raw;
  const count = validQuestionIds.length;
  if (count === 0) return false;
  if (!Array.isArray(questionOrder) || questionOrder.length !== count) return false;
  const validIds = new Set(validQuestionIds);
  const seenIds = new Set<string>();
  for (const id of questionOrder) {
    if (typeof id !== 'string' || !validIds.has(id) || seenIds.has(id)) return false;
    seenIds.add(id);
  }
  if (!Array.isArray(optionOrders) || optionOrders.length !== count) return false;
  if (!optionOrders.every(isOptionOrder)) return false;
  if (!Number.isInteger(index) || (index as number) < 0 || (index as number) >= count) return false;
  if (!Array.isArray(answers) || answers.length !== count) return false;
  for (const answer of answers) {
    if (answer !== null && (!Number.isInteger(answer) || answer < 0 || answer > 3)) return false;
  }
  if (!Array.isArray(checked) || checked.length !== count) return false;
  if (!checked.every((value) => typeof value === 'boolean')) return false;
  return true;
}

/** New shuffled quiz session. `questions` only needs each question's id and option count. */
export function createQuizSession(questions: readonly { id: string; options: readonly string[] }[]): QuizSession {
  const questionOrder = shuffle(questions.map((q) => q.id));
  const byId = new Map(questions.map((q) => [q.id, q]));
  const optionOrders = questionOrder.map((id) => {
    const count = byId.get(id)?.options.length ?? 4;
    return shuffle(Array.from({ length: count }, (_, i) => i));
  });
  return {
    v: 1,
    questionOrder,
    optionOrders,
    index: 0,
    answers: questionOrder.map(() => null),
    checked: questionOrder.map(() => false),
  };
}

export function loadQuizSession(
  userId: string,
  quizId: string,
  validQuestionIds: readonly string[],
): QuizSession | null {
  const key = quizSessionKey(userId, quizId);
  const raw = readJson<unknown>(key);
  if (raw === null) return null;
  if (isValidQuizSession(raw, validQuestionIds)) return raw;
  removeKey(key);
  return null;
}

export function saveQuizSession(userId: string, quizId: string, session: QuizSession): void {
  writeJson(quizSessionKey(userId, quizId), session);
}

export function clearQuizSession(userId: string, quizId: string): void {
  removeKey(quizSessionKey(userId, quizId));
}

export function isValidMistakesSession(raw: unknown, validIds: ReadonlySet<string>): raw is MistakesSession {
  if (!isRecord(raw) || raw.v !== 1) return false;
  const { ids, index } = raw;
  if (!Array.isArray(ids) || ids.length === 0) return false;
  if (!ids.every((id) => typeof id === 'string')) return false;
  if (new Set(ids).size !== ids.length) return false;
  if (!Number.isInteger(index) || (index as number) < 0 || (index as number) >= ids.length) return false;
  // Answered ids may already be mastered (no longer open); every remaining id must exist.
  return ids.slice(index as number).every((id) => validIds.has(id as string));
}

export function createMistakesSession(ids: readonly string[]): MistakesSession {
  return { v: 1, ids: shuffle(ids), index: 0 };
}

export function loadMistakesSession(userId: string, validIds: ReadonlySet<string>): MistakesSession | null {
  const key = mistakesSessionKey(userId);
  const raw = readJson<unknown>(key);
  if (raw === null) return null;
  if (isValidMistakesSession(raw, validIds)) return raw;
  removeKey(key);
  return null;
}

export function saveMistakesSession(userId: string, session: MistakesSession): void {
  writeJson(mistakesSessionKey(userId), session);
}

export function clearMistakesSession(userId: string): void {
  removeKey(mistakesSessionKey(userId));
}
