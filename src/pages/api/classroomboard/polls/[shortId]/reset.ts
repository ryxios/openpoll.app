import type { APIRoute } from 'astro';
import { requireApiKey } from '@/lib/api-auth';
import {
  classroomboardApiResponse,
  pollNotFound,
  requireShortId
} from '@/lib/classroomboard-api';
import { classroomboardPreflight } from '@/lib/classroomboard-cors';
import { jsonResponse } from '@/lib/api-response';
import { resetPollForUser } from '@/lib/poll-service';
import { publishPollUpdate } from '@/lib/realtime';

export const POST: APIRoute = async ({ params, request }) =>
  classroomboardApiResponse(request, async () => {
    const auth = await requireApiKey(request);
    const shortId = requireShortId(params.shortId);
    const poll = await resetPollForUser(auth.userId, shortId);
    if (!poll) throw pollNotFound();

    publishPollUpdate(shortId, 'poll_reset');
    return jsonResponse({
      success: true,
      poll: { shortId, votes: 0 }
    });
  });

export const OPTIONS: APIRoute = ({ request }) =>
  classroomboardPreflight(request);
