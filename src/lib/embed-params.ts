export const MIN_EMBED_SCALE = 0.75;
export const MAX_EMBED_SCALE = 2;

export interface EmbedParams {
  scale: number;
  compact: boolean;
  transparent: boolean;
  showHeader: boolean;
  showStatistics: boolean;
}

export type ResultsView = 'bars' | 'pie' | 'donut';

export interface ResultsEmbedParams {
  view: ResultsView;
  scale: number;
  compact: boolean;
  transparent: boolean;
  showQuestion: boolean;
  showEventName: boolean;
  showStatus: boolean;
  showTotalVotes: boolean;
  showVoteCounts: boolean;
  showPercentages: boolean;
  showLegend: boolean;
}

export function parseScale(value: string | null): number {
  const parsed = Number(value);

  if (value === null || value.trim() === '' || !Number.isFinite(parsed)) {
    return 1;
  }

  return Math.min(Math.max(parsed, MIN_EMBED_SCALE), MAX_EMBED_SCALE);
}

export function parseBoolean(
  value: string | null,
  defaultValue: boolean
): boolean {
  if (value === null) return defaultValue;
  return value === 'true' || value === '1';
}

export function parseEmbedParams(searchParams: URLSearchParams): EmbedParams {
  return {
    scale: parseScale(searchParams.get('scale')),
    compact: parseBoolean(searchParams.get('compact'), false),
    transparent: parseBoolean(searchParams.get('transparent'), false),
    showHeader: parseBoolean(searchParams.get('showHeader'), true),
    showStatistics: parseBoolean(searchParams.get('showStatistics'), true)
  };
}

export function parseResultsView(value: string | null): ResultsView {
  if (value === 'bars' || value === 'pie' || value === 'donut') return value;
  return 'bars';
}

export function parseResultsEmbedParams(
  searchParams: URLSearchParams
): ResultsEmbedParams {
  const embed = parseEmbedParams(searchParams);

  return {
    view: parseResultsView(searchParams.get('view')),
    scale: embed.scale,
    compact: embed.compact,
    transparent: embed.transparent,
    showQuestion: parseBoolean(searchParams.get('showQuestion'), true),
    showEventName: parseBoolean(searchParams.get('showEventName'), false),
    showStatus: parseBoolean(searchParams.get('showStatus'), true),
    showTotalVotes: parseBoolean(searchParams.get('showTotalVotes'), true),
    showVoteCounts: parseBoolean(searchParams.get('showVoteCounts'), true),
    showPercentages: parseBoolean(searchParams.get('showPercentages'), true),
    showLegend: parseBoolean(searchParams.get('showLegend'), true)
  };
}

export function getPollResultPath(shortId: string, embed: boolean): string {
  return `${embed ? '/embed' : ''}/poll/${shortId}`;
}
