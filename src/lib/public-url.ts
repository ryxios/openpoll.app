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

import { defaultResultsView, type PollQuestionType } from './poll-types';

export function buildPollUrls(
  request: Request,
  shortId: string,
  questionType: PollQuestionType = 'choice'
) {
  const origin = getPublicOrigin(request);
  const encodedShortId = encodeURIComponent(shortId);

  const resultsBase = `${origin}/embed/poll/${encodedShortId}/results`;
  return {
    pollUrl: `${origin}/poll/${encodedShortId}`,
    voteUrl: `${origin}/poll/${encodedShortId}/vote`,
    moderatorUrl: `${origin}/poll/${encodedShortId}/moderator`,
    embedUrl: `${origin}/embed/poll/${encodedShortId}`,
    embedVoteUrl: `${origin}/embed/poll/${encodedShortId}/vote`,
    embedModeratorUrl: `${origin}/embed/poll/${encodedShortId}/moderator`,
    resultsEmbedUrl: resultsBase,
    resultsEmbedDefaultUrl: `${resultsBase}?view=${defaultResultsView(questionType)}`,
    ...(questionType === 'choice' || questionType === 'quiz'
      ? {
          resultsEmbedBarsUrl: `${resultsBase}?view=${questionType === 'quiz' ? 'quiz-bars' : 'bars'}`,
          resultsEmbedPieUrl: `${resultsBase}?view=pie`,
          resultsEmbedDonutUrl: `${resultsBase}?view=donut`
        }
      : {}),
    ...(questionType === 'wordcloud'
      ? {
          resultsEmbedWordcloudUrl: `${resultsBase}?view=wordcloud`,
          resultsEmbedWordListUrl: `${resultsBase}?view=word-list`
        }
      : {}),
    ...(questionType === 'scale'
      ? {
          resultsEmbedScaleUrl: `${resultsBase}?view=scale-distribution`,
          resultsEmbedScaleAverageUrl: `${resultsBase}?view=scale-average`
        }
      : {}),
    ...(questionType === 'text'
      ? {
          resultsEmbedTextCardsUrl: `${resultsBase}?view=text-cards`,
          resultsEmbedTextListUrl: `${resultsBase}?view=text-list`
        }
      : {}),
    ...(questionType === 'ranking'
      ? {
          resultsEmbedRankingBarsUrl: `${resultsBase}?view=ranking-bars`,
          resultsEmbedRankingListUrl: `${resultsBase}?view=ranking-list`
        }
      : {})
  };
}
