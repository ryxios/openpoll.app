import type { APIRoute } from 'astro';
import { z } from 'zod';
import { requireApiKey } from '@/lib/api-auth';
import { classroomboardApiResponse } from '@/lib/classroomboard-api';
import { classroomboardPreflight } from '@/lib/classroomboard-cors';
import { ApiError, jsonResponse, readJson } from '@/lib/api-response';
import { createPollForUser } from '@/lib/poll-service';
import { buildPollUrls } from '@/lib/public-url';

export const createPollSchema = z
  .object({
    event: z.string().trim().min(1).max(200).optional(),
    question: z.string().trim().min(1).max(500),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(12),
    isLocked: z.boolean().optional().default(false)
  })
  .superRefine(({ options }, context) => {
    const normalized = options.map((option) => option.toLocaleLowerCase());
    if (new Set(normalized).size !== normalized.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'Poll options must be unique.'
      });
    }
  });

export const POST: APIRoute = async ({ request }) =>
  classroomboardApiResponse(request, async () => {
    const auth = await requireApiKey(request);
    const parsed = createPollSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new ApiError(400, 'BAD_REQUEST', 'Invalid poll payload.');
    }

    const poll = await createPollForUser(auth.userId, parsed.data);
    if (!poll) throw new Error('Created poll could not be loaded');

    return jsonResponse(
      {
        poll: {
          id: poll.id,
          shortId: poll.shortId,
          event: poll.event,
          question: poll.question,
          isLocked: poll.isLocked,
          votes: poll.votes,
          options: poll.options
        },
        urls: buildPollUrls(request, poll.shortId)
      },
      { status: 201 }
    );
  });

export const OPTIONS: APIRoute = ({ request }) =>
  classroomboardPreflight(request);
