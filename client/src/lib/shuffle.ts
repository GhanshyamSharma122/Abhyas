// Fisher-Yates shuffle on a copy (plan §20).
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Shuffled permutation of 0..length-1. */
export function shuffledOrder(length: number): number[] {
  return shuffle(Array.from({ length }, (_, i) => i));
}
