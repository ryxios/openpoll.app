import { describe, expect, it } from 'vitest';
import {
  getPollResultPath,
  parseBoolean,
  parseEmbedParams,
  parseResultsEmbedParams,
  parseResultsView,
  parseScale
} from './embed-params';

describe('embed parameters', () => {
  it('parses the supported query parameters', () => {
    const result = parseEmbedParams(
      new URLSearchParams(
        'scale=1.5&compact=true&transparent=1&showHeader=false&showStatistics=0'
      )
    );

    expect(result).toEqual({
      scale: 1.5,
      compact: true,
      transparent: true,
      showHeader: false,
      showStatistics: false,
      theme: 'default'
    });
  });

  it('defaults invalid scales and clamps finite values', () => {
    expect(parseScale('abc')).toBe(1);
    expect(parseScale(null)).toBe(1);
    expect(parseScale('0')).toBe(0.75);
    expect(parseScale('10')).toBe(2);
  });

  it('accepts showQuestion as the link-builder alias for embed headers', () => {
    expect(
      parseEmbedParams(new URLSearchParams('showQuestion=false')).showHeader
    ).toBe(false);
  });

  it('recognizes only true and 1 as true boolean values', () => {
    expect(parseBoolean(null, true)).toBe(true);
    expect(parseBoolean('true', false)).toBe(true);
    expect(parseBoolean('1', false)).toBe(true);
    expect(parseBoolean('false', true)).toBe(false);
    expect(parseBoolean('unexpected', true)).toBe(false);
  });

  it('keeps normal and embed vote destinations separate', () => {
    expect(getPollResultPath('abc123', false)).toBe('/poll/abc123');
    expect(getPollResultPath('abc123', true)).toBe('/embed/poll/abc123');
  });

  it('parses supported result views and falls back to bars', () => {
    expect(parseResultsView('bars')).toBe('bars');
    expect(parseResultsView('pie')).toBe('pie');
    expect(parseResultsView('donut')).toBe('donut');
    expect(parseResultsView('unknown')).toBe('bars');
    expect(parseResultsView('')).toBe('bars');
    expect(parseResultsView(null)).toBe('bars');
  });

  it('parses the read-only result display options', () => {
    expect(
      parseResultsEmbedParams(
        new URLSearchParams(
          'view=donut&scale=1.25&compact=1&transparent=true&showQuestion=false&showEventName=true&showStatus=false&showTotalVotes=false&showVoteCounts=false&showPercentages=false&showLegend=false'
        )
      )
    ).toEqual({
      view: 'donut',
      scale: 1.25,
      compact: true,
      transparent: true,
      showQuestion: false,
      showEventName: true,
      showStatus: false,
      showTotalVotes: false,
      showVoteCounts: false,
      showPercentages: false,
      showLegend: false,
      theme: 'default'
    });
  });
});
