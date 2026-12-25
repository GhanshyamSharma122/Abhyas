export function normalize(t) {
  return String(t ?? '').replace(/\s+/g, ' ').trim();
}

export function sentences(t) {
  const n = normalize(t);
  if (!n) return [];
  const found = n.match(/[^.!?।]+[.!?।]+(?=\s|$)|[^.!?।]+$/g) ?? [n];
  return found.map((s) => s.trim()).filter(Boolean);
}
