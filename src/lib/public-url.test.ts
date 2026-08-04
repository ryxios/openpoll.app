import { afterEach, describe, expect, it } from 'vitest';
import { buildPollUrls, getPublicOrigin } from './public-url';

const originalPublicAppUrl = process.env.PUBLIC_APP_URL;
const originalBetterAuthUrl = process.env.BETTER_AUTH_URL;

afterEach(() => {
  if (originalPublicAppUrl === undefined) delete process.env.PUBLIC_APP_URL;
  else process.env.PUBLIC_APP_URL = originalPublicAppUrl;
  if (originalBetterAuthUrl === undefined) delete process.env.BETTER_AUTH_URL;
  else process.env.BETTER_AUTH_URL = originalBetterAuthUrl;
});

describe('public poll URLs', () => {
  it('prefers the configured public application origin', () => {
    process.env.PUBLIC_APP_URL = 'https://poll.example.ch/base';
    process.env.BETTER_AUTH_URL = 'https://auth.example.ch';
    const request = new Request(
      'http://internal:4321/api/classroomboard/polls'
    );

    expect(getPublicOrigin(request)).toBe('https://poll.example.ch');
    expect(buildPollUrls(request, 'abc123')).toMatchObject({
      voteUrl: 'https://poll.example.ch/poll/abc123/vote',
      resultsEmbedBarsUrl:
        'https://poll.example.ch/embed/poll/abc123/results?view=bars',
      resultsEmbedPieUrl:
        'https://poll.example.ch/embed/poll/abc123/results?view=pie',
      resultsEmbedDonutUrl:
        'https://poll.example.ch/embed/poll/abc123/results?view=donut'
    });
  });

  it('falls back to the request origin', () => {
    delete process.env.PUBLIC_APP_URL;
    delete process.env.BETTER_AUTH_URL;
    const request = new Request(
      'https://request.example/api/classroomboard/polls'
    );
    expect(getPublicOrigin(request)).toBe('https://request.example');
  });
});
