import type { Poll } from '@/models/types';
import type { PollTheme } from '@/lib/poll-types';
import type { ResultsView } from '@/lib/embed-params';

export interface EmbedLinkOptions {
  route: 'standard' | 'vote' | 'moderator' | 'results';
  view?: ResultsView;
  transparent: boolean;
  compact: boolean;
  scale: number;
  showQuestion: boolean;
  showStatus: boolean;
  showTotalVotes: boolean;
  showVoteCounts: boolean;
  showPercentages: boolean;
  showLegend: boolean;
  theme?: PollTheme;
}

export function buildEmbedUrl(
  baseUrl: string,
  shortId: string,
  options: EmbedLinkOptions
): string {
  const suffix =
    options.route === 'results'
      ? '/results'
      : options.route === 'vote'
        ? '/vote'
        : options.route === 'moderator'
          ? '/moderator'
          : '';
  const url = new URL(`/embed/poll/${shortId}${suffix}`, baseUrl);
  if (options.route === 'results' && options.view)
    url.searchParams.set('view', options.view);
  for (const [key, value] of Object.entries({
    transparent: options.transparent,
    compact: options.compact,
    scale: options.scale,
    showQuestion: options.showQuestion,
    showStatus: options.showStatus,
    showTotalVotes: options.showTotalVotes,
    showVoteCounts: options.showVoteCounts,
    showPercentages: options.showPercentages,
    showLegend: options.showLegend
  }))
    url.searchParams.set(key, String(value));
  if (options.theme && options.theme !== 'default')
    url.searchParams.set('theme', options.theme);
  return url.toString();
}

export const RESULT_VIEWS: Record<
  Poll['questionType'],
  { value: ResultsView; label: string }[]
> = {
  choice: [
    { value: 'bars', label: 'Balken' },
    { value: 'pie', label: 'Kreis' },
    { value: 'donut', label: 'Ring' }
  ],
  quiz: [
    { value: 'quiz-bars', label: 'Quiz-Balken' },
    { value: 'pie', label: 'Kreis' }
  ],
  wordcloud: [
    { value: 'wordcloud', label: 'Wordcloud' },
    { value: 'word-list', label: 'Wortliste' }
  ],
  scale: [
    { value: 'scale-distribution', label: 'Verteilung' },
    { value: 'scale-average', label: 'Durchschnitt' }
  ],
  text: [
    { value: 'text-cards', label: 'Karten' },
    { value: 'text-list', label: 'Liste' }
  ],
  ranking: [
    { value: 'ranking-bars', label: 'Balken' },
    { value: 'ranking-list', label: 'Liste' }
  ]
};
