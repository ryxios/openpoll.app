import { describe, expect, it } from 'vitest';
import {
  defaultResultsView,
  parsePollSettings,
  parsePollTheme
} from './poll-types';

describe('poll type settings', () => {
  it('accepts known themes and safely defaults unknown themes', () => {
    expect(parsePollTheme('pastel')).toBe('pastel');
    expect(parsePollTheme('neon')).toBe('default');
  });
  it('defaults and validates scale settings', () => {
    expect(parsePollSettings('scale', {})).toMatchObject({
      min: 1,
      max: 5,
      step: 1
    });
    expect(() =>
      parsePollSettings('scale', { min: 5, max: 1, step: 1 })
    ).toThrow();
  });
  it('chooses a result view for every question type', () => {
    expect(defaultResultsView('wordcloud')).toBe('wordcloud');
    expect(defaultResultsView('ranking')).toBe('ranking-bars');
  });
});
