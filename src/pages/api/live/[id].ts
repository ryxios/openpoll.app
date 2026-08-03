import type { APIRoute } from 'astro';
import { eq } from 'drizzle-orm';
import { subscribeToPoll, type PollRealtimeEvent } from '@/lib/realtime';
import { polls } from '@/models/schema';
import { db } from '@/utils/db';

const POLL_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
const KEEP_ALIVE_INTERVAL_MS = 15_000;

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

type PollExists = (pollId: string) => Promise<boolean>;

const pollExists: PollExists = async (pollId) => {
  const poll = await db.query.polls.findFirst({
    where: eq(polls.shortId, pollId),
    columns: { id: true }
  });

  return Boolean(poll);
};

export function createPollEventStreamResponse(
  pollId: string,
  request: Request
): Response {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let keepAliveTimer: ReturnType<typeof setInterval> | undefined;
  let cleanup: (() => void) | undefined;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      cleanup = () => {
        if (closed) return;
        closed = true;

        if (keepAliveTimer) {
          clearInterval(keepAliveTimer);
          keepAliveTimer = undefined;
        }

        unsubscribe?.();
        unsubscribe = undefined;
        request.signal.removeEventListener('abort', cleanup!);

        try {
          controller.close();
        } catch {
          // The consumer may already have closed the stream.
        }
      };

      const enqueue = (value: string) => {
        if (closed) return;

        try {
          controller.enqueue(encoder.encode(value));
        } catch (error) {
          console.error('SSE stream failed', { pollId, error });
          cleanup?.();
        }
      };

      const sendEvent = (event: PollRealtimeEvent) => {
        enqueue(`event: poll_update\ndata: ${JSON.stringify(event)}\n\n`);
      };

      enqueue('retry: 3000\n\n');
      enqueue(
        `event: connected\ndata: ${JSON.stringify({
          pollId,
          timestamp: Date.now()
        })}\n\n`
      );

      unsubscribe = subscribeToPoll(pollId, sendEvent);
      keepAliveTimer = setInterval(() => {
        enqueue(`: keep-alive ${Date.now()}\n\n`);
      }, KEEP_ALIVE_INTERVAL_MS);

      request.signal.addEventListener('abort', cleanup, { once: true });
      if (request.signal.aborted) cleanup();
    },
    cancel() {
      cleanup?.();
    }
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no'
    }
  });
}

export async function handlePollRealtimeRequest(
  pollIdParameter: string | undefined,
  request: Request,
  exists: PollExists = pollExists
): Promise<Response> {
  const pollId = pollIdParameter?.trim();

  if (!pollId || !POLL_ID_PATTERN.test(pollId)) {
    return jsonError('A valid poll ID is required', 400);
  }

  if (!(await exists(pollId))) {
    return jsonError('Poll not found', 404);
  }

  return createPollEventStreamResponse(pollId, request);
}

export const GET: APIRoute = async ({ params, request }) => {
  return handlePollRealtimeRequest(params.id, request);
};
