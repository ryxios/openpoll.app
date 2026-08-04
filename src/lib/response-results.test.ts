import { describe, expect, it } from 'vitest';
import type { PollResponse } from '@/models/types';
import {
  buildRankingResults,
  buildScaleResults,
  buildWordcloudResults
} from './response-results';

const response = (id: number, values: Partial<PollResponse>): PollResponse => ({
  id,
  pollId: 1,
  responseType: 'text',
  participantId: null,
  normalizedValue: null,
  textValue: null,
  numberValue: null,
  jsonValue: null,
  createdAt: new Date(),
  ...values
});

describe('typed response results', () => {
  it('aggregates normalized wordcloud terms', () => {
    expect(
      buildWordcloudResults([
        response(1, {
          responseType: 'word',
          textValue: 'Bindung',
          normalizedValue: 'bindung'
        }),
        response(2, {
          responseType: 'word',
          textValue: 'bindung',
          normalizedValue: 'bindung'
        }),
        response(3, {
          responseType: 'word',
          textValue: 'Sicherheit',
          normalizedValue: 'sicherheit'
        })
      ])
    ).toEqual([
      { text: 'Bindung', count: 2 },
      { text: 'Sicherheit', count: 1 }
    ]);
  });
  it('calculates scale average, median and distribution', () => {
    const result = buildScaleResults(
      [1, 3, 5].map((numberValue, index) => response(index, { numberValue }))
    );
    expect(result.average).toBe(3);
    expect(result.median).toBe(3);
    expect(result.distribution).toHaveLength(3);
  });
  it('orders ranking options by average rank', () => {
    const options = [
      { id: 1, pollId: 1, option: 'A', votes: 0 },
      { id: 2, pollId: 1, option: 'B', votes: 0 }
    ];
    const result = buildRankingResults(options, [
      response(1, { responseType: 'ranking', jsonValue: [2, 1] }),
      response(2, { responseType: 'ranking', jsonValue: [2, 1] })
    ]);
    expect(result.map((item) => item.label)).toEqual(['B', 'A']);
  });
});
