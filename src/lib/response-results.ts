import type { PollOption, PollResponse } from '@/models/types';
import { aggregateWordcloudResponses } from './wordcloud';

export function buildWordcloudResults(responses: PollResponse[]) {
  return aggregateWordcloudResponses(responses).map(({ word, count }) => ({
    text: word,
    count
  }));
}

export function buildScaleResults(responses: PollResponse[]) {
  const values = responses
    .map((response) => response.numberValue)
    .filter((value): value is number => value !== null);
  const distribution = new Map<number, number>();
  for (const value of values)
    distribution.set(value, (distribution.get(value) ?? 0) + 1);
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length
    ? sorted.length % 2
      ? sorted[middle]!
      : (sorted[middle - 1]! + sorted[middle]!) / 2
    : null;
  return {
    count: values.length,
    average: values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null,
    median,
    distribution: [...distribution]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value - b.value)
  };
}

export function buildRankingResults(
  options: PollOption[],
  responses: PollResponse[]
) {
  const ranks = new Map(options.map((option) => [option.id, [] as number[]]));
  for (const response of responses) {
    if (!Array.isArray(response.jsonValue)) continue;
    response.jsonValue.forEach((optionId, index) => {
      if (typeof optionId === 'number') ranks.get(optionId)?.push(index + 1);
    });
  }
  return options
    .map((option) => {
      const values = ranks.get(option.id) ?? [];
      return {
        id: option.id,
        label: option.option,
        count: values.length,
        averageRank: values.length
          ? values.reduce((a, b) => a + b, 0) / values.length
          : null
      };
    })
    .sort(
      (a, b) =>
        (a.averageRank ?? Infinity) - (b.averageRank ?? Infinity) || a.id - b.id
    );
}

export function buildQuizResults(responses: PollResponse[]) {
  const graded = responses
    .map((response) => response.jsonValue)
    .filter((value): value is { isCorrect: boolean } =>
      Boolean(
        value &&
          typeof value === 'object' &&
          'isCorrect' in value &&
          typeof value.isCorrect === 'boolean'
      )
    );
  const correct = graded.filter((value) => value.isCorrect).length;
  return {
    count: graded.length,
    correct,
    percentageCorrect: graded.length ? (correct / graded.length) * 100 : 0
  };
}
