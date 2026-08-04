import { describe, expect, it } from 'vitest';
import type { PollResponse } from '@/models/types';
import {
  aggregateWordcloudResponses,
  cleanWord,
  normalizeWord
} from './wordcloud';

function wordResponse(
  id: number,
  textValue: string,
  normalizedValue = normalizeWord(textValue)
): PollResponse {
  return {
    id,
    pollId: 1,
    responseType: 'word',
    participantId: `wc_participant_${id}`,
    normalizedValue,
    textValue,
    numberValue: null,
    jsonValue: null,
    createdAt: new Date()
  };
}

describe('wordcloud normalization and aggregation', () => {
  it('trims and collapses whitespace', () => {
    expect(cleanWord('  sichere   Bindung ')).toBe('sichere Bindung');
  });

  it('normalizes case and punctuation', () => {
    expect(normalizeWord(' Bindung! ')).toBe('bindung');
  });

  it('groups variants while preserving the first spelling', () => {
    expect(
      aggregateWordcloudResponses([
        wordResponse(1, 'Bindung'),
        wordResponse(2, 'bindung'),
        wordResponse(3, 'Bindung!'),
        wordResponse(4, 'Pflege')
      ])
    ).toMatchObject([
      { word: 'Bindung', normalized: 'bindung', count: 3 },
      { word: 'Pflege', normalized: 'pflege', count: 1 }
    ]);
  });

  it('filters German stop words from display data', () => {
    expect(
      aggregateWordcloudResponses([
        wordResponse(1, 'und'),
        wordResponse(2, 'Vertrauen')
      ]).map(({ word }) => word)
    ).toEqual(['Vertrauen']);
  });
});
