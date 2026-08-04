import type { APIRoute } from 'astro';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { createApiKeyForUser } from '@/lib/api-keys';
import { classroomboardApiResponse } from '@/lib/classroomboard-api';
import { classroomboardPreflight } from '@/lib/classroomboard-cors';
import { ApiError, jsonResponse, readJson } from '@/lib/api-response';
import type { User } from 'better-auth';

const createKeySchema = z.object({
  name: z.string().trim().min(1).max(100)
});

export const POST: APIRoute = async ({ request }) =>
  classroomboardApiResponse(request, async () => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'A user session is required.');
    }

    const parsed = createKeySchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new ApiError(400, 'BAD_REQUEST', 'Invalid API key payload.');
    }

    const created = await createApiKeyForUser(
      (session.user as User).id,
      parsed.data.name
    );
    return jsonResponse(
      {
        apiKey: created.apiKey,
        name: created.name,
        keyPrefix: created.keyPrefix
      },
      { status: 201 }
    );
  });

export const OPTIONS: APIRoute = ({ request }) =>
  classroomboardPreflight(request);
