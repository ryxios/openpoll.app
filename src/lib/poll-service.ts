import { pollOptions, polls } from '@/models/schema';
import { db } from '@/utils/db';
import { and, eq } from 'drizzle-orm';

export interface CreatePollInput {
  event?: string;
  question: string;
  options: string[];
  isLocked: boolean;
}

export async function createPollForUser(
  userId: string,
  input: CreatePollInput
) {
  const pollId = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(polls)
      .values({
        event: input.event ?? input.question,
        question: input.question,
        creatorId: userId,
        isLocked: input.isLocked
      })
      .returning({ id: polls.id });

    if (!created) throw new Error('Poll insert returned no row');

    await tx.insert(pollOptions).values(
      input.options.map((option) => ({
        pollId: created.id,
        option,
        votes: 0
      }))
    );
    return created.id;
  });

  return db.query.polls.findFirst({
    where: and(eq(polls.id, pollId), eq(polls.creatorId, userId)),
    with: { options: true }
  });
}

export function getPollForUser(userId: string, shortId: string) {
  return db.query.polls.findFirst({
    where: and(eq(polls.shortId, shortId), eq(polls.creatorId, userId)),
    with: { options: true }
  });
}

export async function setPollLockedForUser(
  userId: string,
  shortId: string,
  isLocked: boolean
) {
  const [updated] = await db
    .update(polls)
    .set({ isLocked })
    .where(and(eq(polls.shortId, shortId), eq(polls.creatorId, userId)))
    .returning();

  return updated;
}

export async function resetPollForUser(userId: string, shortId: string) {
  return db.transaction(async (tx) => {
    const poll = await tx.query.polls.findFirst({
      where: and(eq(polls.shortId, shortId), eq(polls.creatorId, userId))
    });
    if (!poll) return undefined;

    await tx
      .update(pollOptions)
      .set({ votes: 0 })
      .where(eq(pollOptions.pollId, poll.id));
    await tx
      .update(polls)
      .set({ votes: 0 })
      .where(and(eq(polls.id, poll.id), eq(polls.creatorId, userId)));
    return { ...poll, votes: 0 };
  });
}

export async function deletePollForUser(userId: string, shortId: string) {
  return db.transaction(async (tx) => {
    const poll = await tx.query.polls.findFirst({
      where: and(eq(polls.shortId, shortId), eq(polls.creatorId, userId))
    });
    if (!poll) return false;

    await tx.delete(pollOptions).where(eq(pollOptions.pollId, poll.id));
    await tx
      .delete(polls)
      .where(and(eq(polls.id, poll.id), eq(polls.creatorId, userId)));
    return true;
  });
}
