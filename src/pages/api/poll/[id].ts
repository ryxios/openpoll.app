import type { APIRoute } from 'astro';
import { requireApiKey } from '@/lib/api-auth';
import { ApiError, apiErrorResponse, jsonResponse } from '@/lib/api-response';
import { getPollForUser } from '@/lib/poll-service';

// Backwards-compatible endpoint. New integrations should use
// GET /api/classroomboard/polls/:shortId.
export const GET: APIRoute = async ({ params, request }) => {
  try {
    const apiAuth = await requireApiKey(request);
    if (!params.id) throw new ApiError(404, 'NOT_FOUND', 'Poll not found.');

    const poll = await getPollForUser(apiAuth.userId, params.id);
    if (!poll) throw new ApiError(404, 'NOT_FOUND', 'Poll not found.');
    return jsonResponse(poll);
  } catch (error) {
    return apiErrorResponse(error);
  }
};
