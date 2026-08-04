import type { APIRoute } from 'astro';
import { jsonError } from '@/lib/api-response';

// Poll lookup requires a short ID at /api/poll/:id.
export const GET: APIRoute = async () =>
  jsonError(404, 'NOT_FOUND', 'Poll not found.');
