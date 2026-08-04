import type { PollOption } from '@/models/types';

export const POLL_RESULT_COLORS = [
  '#2563eb',
  '#dc2626',
  '#16a34a',
  '#ca8a04',
  '#9333ea',
  '#0891b2',
  '#ea580c',
  '#4f46e5'
] as const;

export interface PollResultItem {
  id: number;
  label: string;
  votes: number;
  percentage: number;
  color: string;
}

export interface PollChartSegment extends PollResultItem {
  dashArray: string;
  dashOffset: number;
}

export interface PollResultsData {
  results: PollResultItem[];
  totalOptionVotes: number;
}

export function getPollResultColor(optionId: number): string {
  const paletteIndex =
    (((optionId - 1) % POLL_RESULT_COLORS.length) + POLL_RESULT_COLORS.length) %
    POLL_RESULT_COLORS.length;
  return `var(--poll-chart-${(paletteIndex % 5) + 1}, ${POLL_RESULT_COLORS[paletteIndex]})`;
}

export function buildPollResults(options: PollOption[]): PollResultsData {
  const orderedOptions = [...options].sort((a, b) => a.id - b.id);
  const totalOptionVotes = orderedOptions.reduce(
    (sum, option) => sum + option.votes,
    0
  );

  return {
    totalOptionVotes,
    results: orderedOptions.map((option) => ({
      id: option.id,
      label: option.option,
      votes: option.votes,
      percentage:
        totalOptionVotes > 0 ? (option.votes / totalOptionVotes) * 100 : 0,
      color: getPollResultColor(option.id)
    }))
  };
}

export function buildChartSegments(
  results: PollResultItem[]
): PollChartSegment[] {
  let offset = 0;

  return results.map((result) => {
    const segment = {
      ...result,
      dashArray: `${result.percentage} ${100 - result.percentage}`,
      dashOffset: offset === 0 ? 0 : -offset
    };
    offset += result.percentage;
    return segment;
  });
}
