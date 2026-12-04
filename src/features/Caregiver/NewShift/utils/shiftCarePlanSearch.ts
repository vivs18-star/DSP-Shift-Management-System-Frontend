import { normalizeCarePlanLabel } from './aiMissingCarePlanHighlight';

/** Cheap edit distance for short fuzzy token matches. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const next = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    next[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = next[j];
  }

  return prev[b.length];
}

function searchStem(word: string): string {
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && word.length > 3) return word.slice(0, -1);
  if (word.endsWith('e') && word.length > 3) return word.slice(0, -1);
  return word;
}

function sharedPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a[i] === b[i]) i += 1;
  return i;
}

function tokenFuzzyMatches(query: string, token: string): boolean {
  if (!query || !token) return false;
  if (token.startsWith(query)) return true;
  if (token.length >= 3 && query.startsWith(token)) return true;
  const queryStem = searchStem(query);
  const tokenStem = searchStem(token);
  if (queryStem.length >= 3 && tokenStem.length >= 3) {
    if (queryStem === tokenStem) return true;
    if (tokenStem.startsWith(queryStem) || queryStem.startsWith(tokenStem)) {
      return true;
    }
  }
  const minPrefix = Math.min(4, query.length);
  if (sharedPrefixLength(query, token) >= minPrefix && minPrefix >= 4) {
    return true;
  }
  return (
    query.length >= 3 && token.length >= 3 && levenshtein(query, token) <= 1
  );
}

/**
 * Score a catalog/item/category label against a DSP search query.
 * Higher is better. 0 means no match.
 */
export function fuzzyCarePlanScore(query: string, text: string): number {
  const q = normalizeCarePlanLabel(query);
  const t = normalizeCarePlanLabel(text);
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.includes(q)) return 90;

  const tokens = t.split(' ').filter(Boolean);
  if (tokens.some((token) => tokenFuzzyMatches(q, token))) return 80;

  const qTokens = q.split(' ').filter(Boolean);
  if (qTokens.length > 1 && qTokens.every((token) => t.includes(token))) {
    return 70;
  }

  return 0;
}

export function fuzzyCarePlanMatches(
  query: string,
  ...texts: Array<string | null | undefined>
): boolean {
  return texts.some((text) => fuzzyCarePlanScore(query, text ?? '') > 0);
}
