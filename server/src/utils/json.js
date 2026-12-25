export function parseJson(text, kind = 'array') {
  if (typeof text !== 'string') throw new Error('Failed to parse model response as JSON');
  let s = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  s = s.replace(/```(?:json)?/gi, '').trim();

  let body;
  if (kind === 'object') {
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a === -1 || b === -1 || b < a) throw new Error('Failed to parse model response as JSON');
    body = s.slice(a, b + 1);
  } else {
    const a = s.indexOf('[');
    const b = s.lastIndexOf(']');
    if (a === -1 || b === -1 || b < a) throw new Error('Failed to parse model response as JSON');
    body = s.slice(a, b + 1);
  }

  const candidates = [
    body,
    escapeNewlinesInStrings(body),
  ];
  candidates.push(candidates[1].replace(/,\s*([}\]])/g, '$1'));

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try next repair
    }
  }
  throw new Error('Failed to parse model response as JSON');
}

export function parseJsonArray(text) {
  const out = parseJson(text, 'array');
  if (!Array.isArray(out)) throw new Error('Failed to parse model response as JSON');
  return out;
}

export function parseJsonObject(text) {
  const out = parseJson(text, 'object');
  if (!out || typeof out !== 'object' || Array.isArray(out)) throw new Error('Failed to parse model response as JSON');
  return out;
}

// Escape raw newlines, carriage returns and tabs that appear inside JSON strings.
function escapeNewlinesInStrings(s) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        inString = false;
        out += ch;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else {
      out += ch;
    }
  }
  return out;
}
