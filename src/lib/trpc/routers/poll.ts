import { z } from 'zod';
import { authenticatedProcedure, publicProcedure, router } from '../root';
import { pollOptions, pollResponses, polls } from '@/models/schema';
import { db } from '@/utils/db';
import type { PollOptionCreate } from '@/models/types';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { publishPollUpdate } from '@/lib/realtime';
import {
  parsePollSettings,
  pollThemeSchema,
  questionTypeSchema,
  type QuizPollSettings,
  type ScalePollSettings,
  type TextPollSettings,
  type WordcloudPollSettings,
  type RankingPollSettings,
  type ChoicePollSettings
} from '@/lib/poll-types';
import { cleanWord, normalizeWord } from '@/lib/wordcloud';

const participantIdSchema = z.string().regex(/^wc_[A-Za-z0-9_-]{8,80}$/);

const createSchema = z.object({
  eventName: z.string().min(1).max(200),
  question: z.string().min(1).max(500),
  questionType: questionTypeSchema.default('choice'),
  options: z.array(z.string().trim().min(1).max(500)).max(200).default([]),
  settings: z.unknown().optional(),
  correctOptionIndexes: z.array(z.number().int().nonnegative()).optional(),
  theme: pollThemeSchema.default('default')
});

export const submitResponseSchema = z.discriminatedUnion('questionType', [
  z.object({
    questionType: z.literal('choice'),
    shortId: z.string(),
    optionIds: z.array(z.number().int()).min(1)
  }),
  z.object({
    questionType: z.literal('quiz'),
    shortId: z.string(),
    optionIds: z.array(z.number().int()).min(1)
  }),
  z.object({
    questionType: z.literal('wordcloud'),
    shortId: z.string(),
    word: z.string(),
    participantId: participantIdSchema
  }),
  z.object({
    questionType: z.literal('scale'),
    shortId: z.string(),
    value: z.number().finite()
  }),
  z.object({
    questionType: z.literal('text'),
    shortId: z.string(),
    text: z.string()
  }),
  z.object({
    questionType: z.literal('ranking'),
    shortId: z.string(),
    optionIds: z.array(z.number().int()).min(1)
  })
]);

function unique<T>(items: T[]) {
  return [...new Set(items)];
}

function validateOptionIds(ids: number[], pollOptionIds: number[]) {
  const submitted = unique(ids);
  if (
    submitted.length !== ids.length ||
    submitted.some((id) => !pollOptionIds.includes(id))
  ) {
    throw new Error('Invalid poll option');
  }
  return submitted;
}

export const pollRouter = router({
  create: authenticatedProcedure
    .input(createSchema)
    .mutation(async ({ input, ctx }) => {
      const lastInsertRowid = await db.transaction(async (tx) => {
        const needsOptions = ['choice', 'ranking', 'quiz'].includes(
          input.questionType
        );
        if (needsOptions && input.options.length < 2)
          throw new Error('At least two options are required');
        if (!needsOptions && input.options.length)
          throw new Error('This question type does not use options');
        const settings = parsePollSettings(
          input.questionType,
          input.questionType === 'quiz'
            ? {
                ...(input.settings as object | undefined),
                correctOptionIds: [1]
              }
            : input.settings
        );
        const poll = await tx.insert(polls).values({
          event: input.eventName,
          question: input.question,
          creatorId: ctx.user.id,
          questionType: input.questionType,
          settingsJson: settings,
          theme: input.theme
        });

        const lastInsertRowid = Number(poll.lastInsertRowid);
        const options = input.options.map((option) => ({
          pollId: Number(poll.lastInsertRowid),
          option,
          votes: 0
        })) as PollOptionCreate[];

        if (options.length) {
          const insertedOptions = await tx
            .insert(pollOptions)
            .values(options)
            .returning({ id: pollOptions.id });
          if (input.questionType === 'quiz') {
            const indexes = unique(input.correctOptionIndexes ?? []);
            if (
              !indexes.length ||
              indexes.some((index) => !insertedOptions[index])
            ) {
              throw new Error('Quiz requires valid correct answers');
            }
            await tx
              .update(polls)
              .set({
                settingsJson: {
                  ...(settings as QuizPollSettings),
                  correctOptionIds: indexes.map(
                    (index) => insertedOptions[index]!.id
                  )
                }
              })
              .where(eq(polls.id, lastInsertRowid));
          }
        }
        return lastInsertRowid;
      });

      const fullPoll = await db.query.polls.findFirst({
        where: eq(polls.id, lastInsertRowid),
        with: { options: true, responses: true }
      });
      return fullPoll!.shortId;
    }),

  get: publicProcedure.input(z.string()).query(async ({ input, ctx }) => {
    const poll = await db.query.polls.findFirst({
      where: eq(polls.shortId, input),
      with: { options: true, responses: true }
    });
    const requesterId = (ctx.user as { id?: string } | undefined)?.id;
    if (!poll) return poll;
    if (poll.questionType === 'wordcloud') {
      const settings = parsePollSettings(
        'wordcloud',
        poll.settingsJson
      ) as WordcloudPollSettings;
      const mayShowResponses =
        settings.showImmediately ||
        poll.isLocked ||
        poll.creatorId === requesterId;
      return {
        ...poll,
        responses: mayShowResponses
          ? poll.responses.map((response) => ({
              ...response,
              participantId: null
            }))
          : []
      };
    }
    if (poll.creatorId === requesterId) return poll;
    if (poll.questionType === 'text') {
      const settings = parsePollSettings(
        'text',
        poll.settingsJson
      ) as TextPollSettings;
      if (!settings.showResponsesLive && !poll.isLocked)
        return { ...poll, responses: [] };
    }
    if (poll.questionType === 'quiz') {
      const settings = parsePollSettings(
        'quiz',
        poll.settingsJson
      ) as QuizPollSettings;
      const mayReveal =
        settings.showCorrectAfterVote ||
        (poll.isLocked && settings.showCorrectWhenClosed);
      if (!mayReveal)
        return {
          ...poll,
          settingsJson: {
            ...settings,
            correctOptionIds: [],
            explanation: undefined
          }
        };
    }
    return poll;
  }),

  getWordcloudParticipantState: publicProcedure
    .input(
      z.object({ shortId: z.string(), participantId: participantIdSchema })
    )
    .query(async ({ input }) => {
      const poll = await db.query.polls.findFirst({
        where: eq(polls.shortId, input.shortId)
      });
      if (!poll || poll.questionType !== 'wordcloud')
        throw new Error('Wordcloud poll not found');
      const settings = parsePollSettings(
        'wordcloud',
        poll.settingsJson
      ) as WordcloudPollSettings;
      const responses = await db.query.pollResponses.findMany({
        where: and(
          eq(pollResponses.pollId, poll.id),
          eq(pollResponses.responseType, 'word'),
          eq(pollResponses.participantId, input.participantId)
        ),
        orderBy: (response, { asc }) => asc(response.id)
      });
      return {
        words: responses.flatMap((response) =>
          response.textValue ? [response.textValue] : []
        ),
        remaining: Math.max(
          settings.maxWordsPerParticipant - responses.length,
          0
        ),
        limit: settings.maxWordsPerParticipant
      };
    }),

  submitResponse: publicProcedure
    .input(submitResponseSchema)
    .mutation(async ({ input }) => {
      const result = await db.transaction(async (tx) => {
        const poll = await tx.query.polls.findFirst({
          where: eq(polls.shortId, input.shortId),
          with: { options: true }
        });
        if (!poll) throw new Error('Poll not found');
        if (poll.isLocked) throw new Error('Poll is closed');
        if (poll.questionType !== input.questionType)
          throw new Error('Response type does not match poll');

        const optionIds = poll.options.map((option) => option.id);
        let feedback: {
          isCorrect?: boolean;
          explanation?: string;
          wordcloud?: { words: string[]; remaining: number; limit: number };
        } = {};

        if (input.questionType === 'choice' || input.questionType === 'quiz') {
          const submitted = validateOptionIds(input.optionIds, optionIds);
          const settings = parsePollSettings(
            poll.questionType,
            poll.settingsJson
          ) as ChoicePollSettings | QuizPollSettings;
          const allowMultiple =
            poll.questionType === 'quiz' ||
            Boolean((settings as ChoicePollSettings).allowMultiple);
          if (!allowMultiple && submitted.length !== 1)
            throw new Error('Only one option may be selected');
          const maxSelections = (settings as ChoicePollSettings).maxSelections;
          if (maxSelections && submitted.length > maxSelections)
            throw new Error('Too many options selected');
          await tx
            .update(pollOptions)
            .set({ votes: sql`${pollOptions.votes} + 1` })
            .where(
              and(
                eq(pollOptions.pollId, poll.id),
                inArray(pollOptions.id, submitted)
              )
            );

          if (input.questionType === 'quiz') {
            const quiz = settings as QuizPollSettings;
            const correct =
              [...quiz.correctOptionIds].sort().join(',') ===
              [...submitted].sort().join(',');
            await tx.insert(pollResponses).values({
              pollId: poll.id,
              responseType: 'quiz',
              jsonValue: { optionIds: submitted, isCorrect: correct }
            });
            if (quiz.showCorrectAfterVote)
              feedback = { isCorrect: correct, explanation: quiz.explanation };
          }
        } else if (input.questionType === 'wordcloud') {
          const settings = parsePollSettings(
            'wordcloud',
            poll.settingsJson
          ) as WordcloudPollSettings;
          const word = cleanWord(input.word, settings.trimWhitespace);
          if (!word.trim()) throw new Error('Word must not be empty');
          if (word.length > settings.maxWordLength)
            throw new Error('Word is too long');
          const normalized = normalizeWord(word, settings.normalizeCase);
          if (!normalized) throw new Error('Word must contain text');

          const existing = await tx.query.pollResponses.findMany({
            where: and(
              eq(pollResponses.pollId, poll.id),
              eq(pollResponses.responseType, 'word'),
              eq(pollResponses.participantId, input.participantId)
            ),
            orderBy: (response, { asc }) => asc(response.id)
          });
          if (existing.length >= settings.maxWordsPerParticipant)
            throw new Error(
              'Du hast bereits die maximale Anzahl Begriffe eingereicht.'
            );
          if (
            !settings.allowDuplicateWordsPerParticipant &&
            existing.some(
              (response) =>
                response.normalizedValue === normalized ||
                normalizeWord(
                  response.textValue ?? '',
                  settings.normalizeCase
                ) === normalized
            )
          )
            throw new Error('Diesen Begriff hast du bereits eingereicht.');

          await tx.insert(pollResponses).values({
            pollId: poll.id,
            responseType: 'word',
            participantId: input.participantId,
            textValue: word,
            normalizedValue: normalized
          });
          feedback.wordcloud = {
            words: [
              ...existing.flatMap((response) =>
                response.textValue ? [response.textValue] : []
              ),
              word
            ],
            remaining: Math.max(
              settings.maxWordsPerParticipant - existing.length - 1,
              0
            ),
            limit: settings.maxWordsPerParticipant
          };
        } else if (input.questionType === 'scale') {
          const settings = parsePollSettings(
            'scale',
            poll.settingsJson
          ) as ScalePollSettings;
          const steps = (input.value - settings.min) / settings.step;
          if (
            input.value < settings.min ||
            input.value > settings.max ||
            Math.abs(steps - Math.round(steps)) > 1e-8
          )
            throw new Error('Invalid scale value');
          await tx.insert(pollResponses).values({
            pollId: poll.id,
            responseType: 'scale',
            numberValue: input.value
          });
        } else if (input.questionType === 'text') {
          const settings = parsePollSettings(
            'text',
            poll.settingsJson
          ) as TextPollSettings;
          const text = input.text.trim();
          if (!text || text.length > (settings.maxLength ?? 500))
            throw new Error('Invalid text response');
          await tx
            .insert(pollResponses)
            .values({ pollId: poll.id, responseType: 'text', textValue: text });
        } else {
          const settings = parsePollSettings(
            'ranking',
            poll.settingsJson
          ) as RankingPollSettings;
          const submitted = validateOptionIds(input.optionIds, optionIds);
          const expected = settings.maxRankedItems ?? optionIds.length;
          if (submitted.length !== expected)
            throw new Error('Ranking has the wrong number of options');
          await tx.insert(pollResponses).values({
            pollId: poll.id,
            responseType: 'ranking',
            jsonValue: submitted
          });
        }
        await tx
          .update(polls)
          .set({ votes: sql`${polls.votes} + 1` })
          .where(eq(polls.id, poll.id));
        return feedback;
      });
      publishPollUpdate(
        input.shortId,
        input.questionType === 'wordcloud' ? 'poll_updated' : 'vote'
      );
      return result;
    }),

  vote: publicProcedure
    .input(
      z.object({
        shortId: z.string(),
        optionIds: z.array(z.number())
      })
    )
    .mutation(async ({ input }) => {
      await db.transaction(async (tx) => {
        const poll = await tx.query.polls.findFirst({
          where: eq(polls.shortId, input.shortId)
        });
        if (!poll) {
          throw new Error('Poll not found');
        }
        if (poll.isLocked || poll.questionType !== 'choice')
          throw new Error('Poll cannot accept choice votes');
        const owned = await tx
          .select({ id: pollOptions.id })
          .from(pollOptions)
          .where(eq(pollOptions.pollId, poll.id));
        const submitted = validateOptionIds(
          input.optionIds,
          owned.map(({ id }) => id)
        );
        const settings = parsePollSettings(
          'choice',
          poll.settingsJson
        ) as ChoicePollSettings;
        if (!settings.allowMultiple && submitted.length !== 1)
          throw new Error('Only one option may be selected');
        await tx
          .update(pollOptions)
          .set({ votes: sql`${pollOptions.votes} + 1` })
          .where(
            and(
              eq(pollOptions.pollId, poll.id),
              inArray(pollOptions.id, submitted)
            )
          );
        await tx
          .update(polls)
          .set({
            votes: sql`${polls.votes} + 1`
          })
          .where(eq(polls.id, poll.id));
      });

      publishPollUpdate(input.shortId, 'vote');
    }),
  selectCurrentPollOption: authenticatedProcedure
    .input(
      z.object({
        shortId: z.string(),
        optionId: z.number()
      })
    )
    .mutation(async ({ input, ctx }) => {
      const poll = await db.query.polls.findFirst({
        where: eq(polls.shortId, input.shortId)
      });

      if (!poll) {
        throw new Error('Poll not found');
      }

      if (poll.creatorId !== ctx.user.id) {
        throw new Error('You are not the creator of this poll');
      }

      const option = await db.query.pollOptions.findFirst({
        where: and(
          eq(pollOptions.id, input.optionId),
          eq(pollOptions.pollId, poll.id)
        )
      });
      if (!option) throw new Error('Invalid poll option');

      await db
        .update(polls)
        .set({
          selectedPollOptionId: input.optionId
        })
        .where(eq(polls.id, poll.id));

      publishPollUpdate(input.shortId, 'poll_updated');
    }),

  deletePollOption: authenticatedProcedure
    .input(
      z.object({
        shortId: z.string(),
        optionId: z.number()
      })
    )
    .mutation(async ({ input, ctx }) => {
      const poll = await db.query.polls.findFirst({
        where: eq(polls.shortId, input.shortId)
      });

      if (!poll) {
        throw new Error('Poll not found');
      }

      if (poll.creatorId !== ctx.user.id) {
        throw new Error('You are not the creator of this poll');
      }

      await db
        .delete(pollOptions)
        .where(
          and(
            eq(pollOptions.id, input.optionId),
            eq(pollOptions.pollId, poll.id)
          )
        );

      publishPollUpdate(input.shortId, 'option_deleted');
    }),

  editPollOption: authenticatedProcedure
    .input(
      z.object({
        shortId: z.string(),
        optionId: z.number(),
        optionText: z.string().min(1).max(200)
      })
    )
    .mutation(async ({ input, ctx }) => {
      const poll = await db.query.polls.findFirst({
        where: eq(polls.shortId, input.shortId)
      });

      if (!poll) {
        throw new Error('Poll not found');
      }

      if (poll.creatorId !== ctx.user.id) {
        throw new Error('You are not the creator of this poll');
      }

      await db
        .update(pollOptions)
        .set({
          option: input.optionText
        })
        .where(
          and(
            eq(pollOptions.id, input.optionId),
            eq(pollOptions.pollId, poll.id)
          )
        );

      publishPollUpdate(input.shortId, 'option_updated');
    })
});
