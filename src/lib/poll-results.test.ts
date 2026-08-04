import { describe, expect, it } from 'vitest';
import type { PollOption } from '@/models/types';
import {
  buildChartSegments,
  buildPollResults,
  getPollResultColor
} from './poll-results';

function option(id: number, votes: number, label = `Option ${id}`): PollOption {
  return { id, pollId: 1, option: label, votes };
}

describe('poll result calculations', () => {
  it('calculates percentages from option votes', () => {
    const data = buildPollResults([option(1, 20), option(2, 10)]);

    expect(data.totalOptionVotes).toBe(30);
    expect(data.results[0].percentage).toBeCloseTo(66.6667, 3);
    expect(data.results[1].percentage).toBeCloseTo(33.3333, 3);
  });

  it('does not use poll submission count for multiple-choice percentages', () => {
    const data = buildPollResults([option(1, 8), option(2, 7), option(3, 5)]);

    expect(data.totalOptionVotes).toBe(20);
    expect(data.results.map((result) => result.percentage)).toEqual([
      40, 35, 25
    ]);
  });

  it('returns finite zero percentages for an empty result', () => {
    const data = buildPollResults([option(1, 0), option(2, 0)]);

    expect(data.totalOptionVotes).toBe(0);
    expect(data.results.every((result) => result.percentage === 0)).toBe(true);
    expect(
      data.results.every((result) => Number.isFinite(result.percentage))
    ).toBe(true);
  });

  it('keeps creation order and colors stable when votes change', () => {
    const before = buildPollResults([
      option(9, 1),
      option(3, 2),
      option(6, 3)
    ]).results;
    const after = buildPollResults([
      option(6, 30),
      option(9, 10),
      option(3, 20)
    ]).results;

    expect(before.map((result) => result.id)).toEqual([3, 6, 9]);
    expect(after.map((result) => result.id)).toEqual([3, 6, 9]);
    expect(after.map((result) => result.color)).toEqual(
      before.map((result) => result.color)
    );
    expect(before[0].color).toBe(getPollResultColor(3));
  });

  it('keeps colors stable when an earlier option is removed', () => {
    const before = buildPollResults([
      option(21, 1),
      option(22, 2),
      option(23, 3)
    ]).results;
    const after = buildPollResults([option(22, 2), option(23, 3)]).results;

    expect(after.map(({ id, color }) => ({ id, color }))).toEqual(
      before.slice(1).map(({ id, color }) => ({ id, color }))
    );
  });

  it('builds chart segments covering a complete circle', () => {
    const results = buildPollResults([
      option(1, 8),
      option(2, 7),
      option(3, 5)
    ]).results;
    const segments = buildChartSegments(results);

    expect(
      segments.reduce((sum, segment) => sum + segment.percentage, 0)
    ).toBeCloseTo(100);
    expect(segments.map((segment) => segment.dashOffset)).toEqual([
      0, -40, -75
    ]);
  });
});
