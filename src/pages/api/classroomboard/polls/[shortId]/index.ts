import type { APIRoute } from 'astro';
import { requireApiKey } from '@/lib/api-auth';
import {
  classroomboardApiResponse,
  pollNotFound,
  requireShortId
} from '@/lib/classroomboard-api';
import { classroomboardPreflight } from '@/lib/classroomboard-cors';
import { jsonResponse } from '@/lib/api-response';
import { deletePollForUser, getPollForUser } from '@/lib/poll-service';
import { buildPollUrls } from '@/lib/public-url';
import { publishPollUpdate } from '@/lib/realtime';

export const GET: APIRoute = async ({ params, request }) =>
  classroomboardApiResponse(request, async () => {
    const auth = await requireApiKey(request);
    const shortId = requireShortId(params.shortId);
    const poll = await getPollForUser(auth.userId, shortId);
    if (!poll) throw pollNotFound();

    return jsonResponse({
      poll: {
        id: poll.id,
        shortId: poll.shortId,
        event: poll.event,
        question: poll.question,
        isLocked: poll.isLocked,
        votes: poll.votes,
        questionType: poll.questionType,
        settings: poll.settingsJson,
        theme: poll.theme,
        options: poll.options.map(({ id, option, votes }) => ({
          id,
          option,
          votes
        }))
      },
      urls: buildPollUrls(request, poll.shortId, poll.questionType)
    });
  });

export const DELETE: APIRoute = async ({ params, request }) =>
  classroomboardApiResponse(request, async () => {
    const auth = await requireApiKey(request);
    const shortId = requireShortId(params.shortId);
    if (!(await deletePollForUser(auth.userId, shortId))) throw pollNotFound();

    publishPollUpdate(shortId, 'poll_deleted');
    return jsonResponse({ success: true });
  });

export const OPTIONS: APIRoute = ({ request }) =>
  classroomboardPreflight(request);
