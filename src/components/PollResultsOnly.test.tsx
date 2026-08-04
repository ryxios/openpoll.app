import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Poll } from '@/models/types';
import PollResultsOnly from './PollResultsOnly';

function poll(votes: number, firstOption = 'Option A'): Poll {
  return {
    id: 1,
    timestamp: '2026-08-04T00:00:00.000Z',
    event: 'Test event',
    question: 'Test question',
    views: 0,
    votes,
    shortId: 'test-poll',
    creatorId: 'test-user',
    isLocked: false,
    selectedPollOptionId: null,
    questionType: 'choice',
    settingsJson: null,
    theme: 'default',
    responses: [],
    options: [
      { id: 1, pollId: 1, option: firstOption, votes },
      { id: 2, pollId: 1, option: 'Option B', votes: 0 }
    ]
  };
}

describe('PollResultsOnly SSR', () => {
  it('does not retain stale poll data between server renders', () => {
    const before = renderToString(<PollResultsOnly poll={poll(2)} />);
    const after = renderToString(<PollResultsOnly poll={poll(3)} />);

    expect(before).toContain('<dd>2</dd>');
    expect(after).toContain('<dd>3</dd>');
    expect(after).not.toContain('2 Stimmen');
  });

  it('renders markdown-looking option labels without interactive links', () => {
    const html = renderToString(
      <PollResultsOnly poll={poll(1, '[Documentation](https://example.com)')} />
    );

    expect(html).toContain('[Documentation](https://example.com)');
    expect(html).not.toContain('<a');
    expect(html).not.toContain('href=');
  });
});
