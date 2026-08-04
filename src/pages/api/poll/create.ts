import type { APIRoute } from 'astro';
import { z } from 'zod';
import { requireApiKey } from '@/lib/api-auth';
import {
  ApiError,
  apiErrorResponse,
  jsonResponse,
  readJson
} from '@/lib/api-response';
import { createPollForUser } from '@/lib/poll-service';
import { getPublicOrigin } from '@/lib/public-url';

const createInput = z.object({
  name: z.string().trim().min(1).max(200),
  question: z.string().trim().min(1).max(200),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(200)
});

export type CreateInput = z.infer<typeof createInput>;

// Backwards-compatible endpoint. New integrations should use
// POST /api/classroomboard/polls.
export const POST: APIRoute = async ({ request }) => {
  try {
    const apiAuth = await requireApiKey(request);
    const parsed = createInput.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new ApiError(400, 'BAD_REQUEST', 'Invalid poll payload.');
    }

    const fullPoll = await createPollForUser(apiAuth.userId, {
      event: parsed.data.name,
      question: parsed.data.question,
      options: parsed.data.options,
      isLocked: false
    });
    if (!fullPoll) throw new Error('Created poll could not be loaded');

    const origin = getPublicOrigin(request);
    return jsonResponse({
      ...fullPoll,
      url: `${origin}/poll/${encodeURIComponent(fullPoll.shortId)}`,
      api_url: `${origin}/api/poll/${encodeURIComponent(fullPoll.shortId)}`
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
};
