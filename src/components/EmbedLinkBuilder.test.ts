import { describe, expect, it } from 'vitest';
import { buildEmbedUrl } from './EmbedLinkBuilder';

describe('embed URL builder', () => {
  it('builds themed result URLs without secrets', () => {
    const url = buildEmbedUrl('https://poll.example', 'abc 123', {
      route: 'results',
      view: 'wordcloud',
      transparent: true,
      compact: false,
      scale: 1.25,
      showQuestion: true,
      showStatus: true,
      showTotalVotes: true,
      showVoteCounts: false,
      showPercentages: false,
      showLegend: false,
      theme: 'pastel'
    });
    expect(url).toContain('/embed/poll/abc%20123/results');
    expect(url).toContain('view=wordcloud');
    expect(url).toContain('theme=pastel');
    expect(url).not.toMatch(/api.?key|token|secret/i);
  });
});
