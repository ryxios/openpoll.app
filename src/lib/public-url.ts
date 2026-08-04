function configuredPublicUrl(): string | undefined {
  return process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL;
}

export function getPublicOrigin(request: Request): string {
  const configured = configuredPublicUrl();

  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the request URL for an invalid optional configuration.
    }
  }

  return new URL(request.url).origin;
}

export function buildPollUrls(request: Request, shortId: string) {
  const origin = getPublicOrigin(request);
  const encodedShortId = encodeURIComponent(shortId);

  return {
    pollUrl: `${origin}/poll/${encodedShortId}`,
    voteUrl: `${origin}/poll/${encodedShortId}/vote`,
    moderatorUrl: `${origin}/poll/${encodedShortId}/moderator`,
    embedUrl: `${origin}/embed/poll/${encodedShortId}`,
    embedVoteUrl: `${origin}/embed/poll/${encodedShortId}/vote`,
    embedModeratorUrl: `${origin}/embed/poll/${encodedShortId}/moderator`,
    resultsEmbedUrl: `${origin}/embed/poll/${encodedShortId}/results`,
    resultsEmbedBarsUrl: `${origin}/embed/poll/${encodedShortId}/results?view=bars`,
    resultsEmbedPieUrl: `${origin}/embed/poll/${encodedShortId}/results?view=pie`,
    resultsEmbedDonutUrl: `${origin}/embed/poll/${encodedShortId}/results?view=donut`
  };
}
