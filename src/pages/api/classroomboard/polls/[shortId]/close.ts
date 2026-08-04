import type { APIRoute } from 'astro';
import { requireApiKey } from '@/lib/api-auth';
import {
  classroomboardApiResponse,
  pollNotFound,
  requireShortId
} from '@/lib/classroomboard-api';
import { classroomboardPreflight } from '@/lib/classroomboard-cors';
import { jsonResponse } from '@/lib/api-response';
import { setPollLockedForUser } from '@/lib/poll-service';
import { publishPollUpdate } from '@/lib/realtime';

export const POST: APIRoute = async ({ params, request }) =>
  classroomboardApiResponse(request, async () => {
    const auth = await requireApiKey(request);
    const shortId = requireShortId(params.shortId);
    const poll = await setPollLockedForUser(auth.userId, shortId, true);
    if (!poll) throw pollNotFound();

    publishPollUpdate(shortId, 'poll_closed');
    return jsonResponse({
      success: true,
      poll: { shortId, isLocked: true }
    });
  });

export const OPTIONS: APIRoute = ({ request }) =>
  classroomboardPreflight(request);
