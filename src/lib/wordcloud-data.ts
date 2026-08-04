import { and, asc, eq } from 'drizzle-orm';
import { pollResponses } from '@/models/schema';
import { db } from '@/utils/db';
import { aggregateWordcloudResponses } from './wordcloud';

export async function getWordcloudData(pollId: number) {
  const responses = await db.query.pollResponses.findMany({
    where: and(
      eq(pollResponses.pollId, pollId),
      eq(pollResponses.responseType, 'word')
    ),
    orderBy: asc(pollResponses.id)
  });
  return aggregateWordcloudResponses(responses);
}
