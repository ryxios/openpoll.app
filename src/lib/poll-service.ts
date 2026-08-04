import { pollOptions, pollResponses, polls } from '@/models/schema';
import { db } from '@/utils/db';
import { and, eq } from 'drizzle-orm';
import {
  parsePollSettings,
  type PollQuestionType,
  type PollTheme,
  type QuizPollSettings
} from './poll-types';

export interface CreatePollInput {
  event?: string;
  question: string;
  options: string[];
  isLocked: boolean;
  questionType?: PollQuestionType;
  settings?: unknown;
  theme?: PollTheme;
  correctOptionIndexes?: number[];
}

export async function createPollForUser(
  userId: string,
  input: CreatePollInput
) {
  const pollId = await db.transaction(async (tx) => {
    const questionType = input.questionType ?? 'choice';
    const needsOptions = ['choice', 'ranking', 'quiz'].includes(questionType);
    if (needsOptions && input.options.length < 2)
      throw new Error('At least two options are required');
    if (!needsOptions && input.options.length)
      throw new Error('This question type does not use options');
    const settings = parsePollSettings(
      questionType,
      questionType === 'quiz'
        ? { ...(input.settings as object | undefined), correctOptionIds: [1] }
        : input.settings
    );
    const [created] = await tx
      .insert(polls)
      .values({
        event: input.event ?? input.question,
        question: input.question,
        creatorId: userId,
        isLocked: input.isLocked,
        questionType,
        settingsJson: settings,
        theme: input.theme ?? 'default'
      })
      .returning({ id: polls.id });

    if (!created) throw new Error('Poll insert returned no row');

    const insertedOptions = input.options.length
      ? await tx
          .insert(pollOptions)
          .values(
            input.options.map((option) => ({
              pollId: created.id,
              option,
              votes: 0
            }))
          )
          .returning({ id: pollOptions.id })
      : [];
    if (questionType === 'quiz') {
      const indexes = [...new Set(input.correctOptionIndexes ?? [])];
      if (!indexes.length || indexes.some((index) => !insertedOptions[index]))
        throw new Error('Quiz requires valid correct answers');
      await tx
        .update(polls)
        .set({
          settingsJson: {
            ...(settings as QuizPollSettings),
            correctOptionIds: indexes.map((index) => insertedOptions[index]!.id)
          }
        })
        .where(eq(polls.id, created.id));
    }
    return created.id;
  });

  return db.query.polls.findFirst({
    where: and(eq(polls.id, pollId), eq(polls.creatorId, userId)),
    with: { options: true, responses: true }
  });
}

export function getPollForUser(userId: string, shortId: string) {
  return db.query.polls.findFirst({
    where: and(eq(polls.shortId, shortId), eq(polls.creatorId, userId)),
    with: { options: true, responses: true }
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
    await tx.delete(pollResponses).where(eq(pollResponses.pollId, poll.id));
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
    await tx.delete(pollResponses).where(eq(pollResponses.pollId, poll.id));
    await tx
      .delete(polls)
      .where(and(eq(polls.id, poll.id), eq(polls.creatorId, userId)));
    return true;
  });
}
