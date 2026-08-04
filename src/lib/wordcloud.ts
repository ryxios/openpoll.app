import type { PollResponse } from '@/models/types';

export const WORDCLOUD_STOP_WORDS = new Set([
  'ich',
  'und',
  'oder',
  'der',
  'die',
  'das',
  'ein',
  'eine',
  'ist',
  'sehr'
]);

export function cleanWord(value: string, trimWhitespace = true): string {
  return trimWhitespace ? value.trim().replace(/\s+/g, ' ') : value;
}

export function normalizeWord(value: string, normalizeCase = true): string {
  const cleaned = cleanWord(value, true).replace(/[.,!?;:]/g, '');
  return normalizeCase ? cleaned.toLocaleLowerCase('de-CH') : cleaned;
}

export interface WordcloudDatum {
  word: string;
  normalized: string;
  count: number;
  firstResponseId: number;
}

export function aggregateWordcloudResponses(
  responses: PollResponse[]
): WordcloudDatum[] {
  const terms = new Map<string, WordcloudDatum>();
  for (const response of [...responses].sort((a, b) => a.id - b.id)) {
    if (response.responseType !== 'word' || !response.textValue) continue;
    const normalized =
      response.normalizedValue ?? normalizeWord(response.textValue);
    if (!normalized || WORDCLOUD_STOP_WORDS.has(normalized)) continue;
    const existing = terms.get(normalized);
    if (existing) existing.count += 1;
    else {
      terms.set(normalized, {
        word: response.textValue,
        normalized,
        count: 1,
        firstResponseId: response.id
      });
    }
  }
  return [...terms.values()].sort(
    (a, b) => b.count - a.count || a.firstResponseId - b.firstResponseId
  );
}
