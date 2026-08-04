import { useMemo, useState } from 'react';
import { Button } from './ui/button';
import type { Poll } from '@/models/types';
import {
  defaultResultsView,
  POLL_THEMES,
  type PollTheme
} from '@/lib/poll-types';
import { parseResultsView, type ResultsView } from '@/lib/embed-params';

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

const views: Record<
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

export function EmbedLinkBuilder({
  poll,
  baseUrl
}: {
  poll: Poll;
  baseUrl: string;
}) {
  const [options, setOptions] = useState<EmbedLinkOptions>({
    route: 'results',
    view: defaultResultsView(poll.questionType) as ResultsView,
    transparent: false,
    compact: false,
    scale: 1,
    showQuestion: true,
    showStatus: true,
    showTotalVotes: true,
    showVoteCounts: true,
    showPercentages: true,
    showLegend: true,
    theme: poll.theme
  });
  const update = <K extends keyof EmbedLinkOptions>(
    key: K,
    value: EmbedLinkOptions[K]
  ) => setOptions((current) => ({ ...current, [key]: value }));
  const safeOptions = {
    ...options,
    view: parseResultsView(options.view ?? null, poll.questionType)
  };
  const url = useMemo(
    () => buildEmbedUrl(baseUrl, poll.shortId, safeOptions),
    [
      baseUrl,
      poll.shortId,
      safeOptions.route,
      safeOptions.view,
      safeOptions.transparent,
      safeOptions.compact,
      safeOptions.scale,
      safeOptions.showQuestion,
      safeOptions.showStatus,
      safeOptions.showTotalVotes,
      safeOptions.showVoteCounts,
      safeOptions.showPercentages,
      safeOptions.showLegend,
      safeOptions.theme
    ]
  );
  return (
    <details className="mt-6 rounded-md border p-4">
      <summary className="cursor-pointer font-semibold">Embed-Links</summary>
      <div className="mt-4 space-y-4">
        <nav className="flex flex-wrap gap-3 text-sm">
          <a className="underline" href={`${baseUrl}/poll/${poll.shortId}`}>
            Poll-Seite
          </a>
          <a
            className="underline"
            href={`${baseUrl}/poll/${poll.shortId}/vote`}
          >
            Vote-Seite
          </a>
          <a
            className="underline"
            href={`${baseUrl}/poll/${poll.shortId}/moderator`}
          >
            Moderator-Seite
          </a>
        </nav>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Route
            <select
              className="block w-full rounded border p-2"
              value={options.route}
              onChange={(event) =>
                update('route', event.target.value as EmbedLinkOptions['route'])
              }
            >
              <option value="standard">Standard</option>
              <option value="vote">Vote</option>
              <option value="moderator">Moderator</option>
              <option value="results">Ergebnisse</option>
            </select>
          </label>
          {options.route === 'results' && (
            <label>
              Ansicht
              <select
                className="block w-full rounded border p-2"
                value={safeOptions.view}
                onChange={(event) =>
                  update('view', event.target.value as ResultsView)
                }
              >
                {views[poll.questionType].map((view) => (
                  <option key={view.value} value={view.value}>
                    {view.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Theme
            <select
              className="block w-full rounded border p-2"
              value={options.theme}
              onChange={(event) =>
                update('theme', event.target.value as PollTheme)
              }
            >
              {POLL_THEMES.map((theme) => (
                <option key={theme}>{theme}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <label>
            Skalierung{' '}
            <input
              type="number"
              min="0.75"
              max="2"
              step="0.05"
              value={options.scale}
              onChange={(event) => update('scale', Number(event.target.value))}
            />
          </label>
          {(
            [
              'transparent',
              'compact',
              'showQuestion',
              'showStatus',
              'showTotalVotes',
              'showVoteCounts',
              'showPercentages',
              'showLegend'
            ] as const
          ).map((key) => (
            <label key={key} className="flex gap-2">
              <input
                type="checkbox"
                checked={options[key]}
                onChange={(event) => update(key, event.target.checked)}
              />
              {key}
            </label>
          ))}
        </div>
        <output className="block break-all rounded bg-muted p-3 text-sm">
          {url}
        </output>
        <div className="flex gap-2">
          <Button
            type="button"
            onClick={() => navigator.clipboard.writeText(url)}
          >
            Kopieren
          </Button>
          <Button type="button" variant="outline" asChild>
            <a href={url} target="_blank" rel="noreferrer">
              Öffnen
            </a>
          </Button>
        </div>
      </div>
    </details>
  );
}
