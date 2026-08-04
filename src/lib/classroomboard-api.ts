import { ApiError, apiErrorResponse } from './api-response';
import { withClassroomboardCors } from './classroomboard-cors';

export async function classroomboardApiResponse(
  request: Request,
  handler: () => Promise<Response>
): Promise<Response> {
  try {
    return withClassroomboardCors(request, await handler());
  } catch (error) {
    return withClassroomboardCors(request, apiErrorResponse(error));
  }
}

export function requireShortId(shortId: string | undefined): string {
  if (!shortId) {
    throw new ApiError(404, 'NOT_FOUND', 'Poll not found.');
  }
  return shortId;
}

export function pollNotFound(): ApiError {
  return new ApiError(404, 'NOT_FOUND', 'Poll not found.');
}
