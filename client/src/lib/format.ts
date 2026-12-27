/** Join class names, skipping falsy values. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export function optionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? String(index + 1);
}

/** mm:ss timer text for a number of seconds. */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Local date like "25 Dec 2026". */
export function formatDate(value: string | Date): string {
  const date = toDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

/** Local date and time like "25 Dec 2026, 9:30 am". */
export function formatDateTime(value: string | Date): string {
  const date = toDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** Round to one decimal and drop a trailing ".0" (8 -> "8", 7.55 -> "7.6"). */
export function formatOneDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${formatOneDecimal(value)}%`;
}

export function formatScoreOutOfTen(value: number | null): string {
  return value === null ? '—' : `${formatOneDecimal(value)} / 10`;
}

/** Languages supported by Sarvam Bulbul v4 Flash read-aloud. */
export const TTS_SUPPORTED_LANGUAGES = new Set<string>([
  'en-IN',
  'hi-IN',
  'bn-IN',
  'gu-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
]);

export function isTtsSupported(language: string): boolean {
  return TTS_SUPPORTED_LANGUAGES.has(language);
}

/**
 * Speech text for feedback (plan §25.2): at most `max` characters, cut at the
 * last sentence end when possible.
 */
export function toSpeechText(t: string, max = 1000): string {
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const end = Math.max(...['.', '!', '?', '।'].map((c) => head.lastIndexOf(c)));
  return end > 0 ? head.slice(0, end + 1) : head;
}

let draftCounter = 0;

/** Stable key for a local draft question or key point. */
export function newDraftKey(): string {
  draftCounter += 1;
  return `draft-${Date.now().toString(36)}-${draftCounter}`;
}

/** Replace a string's whitespace runs with single spaces and trim. */
export function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Split comma-separated keywords into trimmed, non-empty entries. */
export function parseKeywords(text: string): string[] {
  return text
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

/** Append a transcript or OCR text to existing answer text. */
export function appendText(existing: string, addition: string): string {
  const add = addition.trim();
  if (!add) return existing;
  const base = existing.replace(/\s+$/, '');
  return base ? `${base} ${add}` : add;
}
