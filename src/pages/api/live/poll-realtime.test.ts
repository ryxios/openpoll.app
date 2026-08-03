import { describe, expect, it, vi } from 'vitest';
import { publishPollUpdate } from '@/lib/realtime';

vi.mock('@/utils/db', () => ({ db: {} }));

import { handlePollRealtimeRequest } from './[id]';

async function readEvents(response: Response, count: number): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let result = '';

  for (let index = 0; index < count; index += 1) {
    const chunk = await reader.read();
    result += decoder.decode(chunk.value, { stream: true });
  }

  await reader.cancel();
  return result;
}

describe('poll realtime endpoint', () => {
  it('rejects a missing or invalid poll ID', async () => {
    const exists = vi.fn(async () => true);

    const missing = await handlePollRealtimeRequest(
      undefined,
      new Request('http://localhost/api/live/'),
      exists
    );
    const invalid = await handlePollRealtimeRequest(
      'not valid!',
      new Request('http://localhost/api/live/not%20valid!'),
      exists
    );

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(exists).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown poll', async () => {
    const response = await handlePollRealtimeRequest(
      'unknown',
      new Request('http://localhost/api/live/unknown'),
      async () => false
    );

    expect(response.status).toBe(404);
  });

  it('opens an SSE stream and sends connected and poll events', async () => {
    const response = await handlePollRealtimeRequest(
      'poll-a',
      new Request('http://localhost/api/live/poll-a'),
      async () => true
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/event-stream');

    publishPollUpdate('poll-a', 'vote');
    const events = await readEvents(response, 3);

    expect(events).toContain('retry: 3000');
    expect(events).toContain('event: connected');
    expect(events).toContain('event: poll_update');
    expect(events).toContain('"type":"vote"');
  });
});
