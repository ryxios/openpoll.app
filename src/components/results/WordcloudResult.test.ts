import { describe, expect, it } from 'vitest';
import { getWordcloudFontSize } from './WordcloudResult';

describe('wordcloud font sizing', () => {
  it('gives frequent terms more visual weight with bounded logarithmic sizing', () => {
    expect(getWordcloudFontSize(20, 20)).toBe(90);
    expect(getWordcloudFontSize(10, 20)).toBeGreaterThan(
      getWordcloudFontSize(1, 20)
    );
    expect(getWordcloudFontSize(1, 20)).toBe(20);
  });
});
