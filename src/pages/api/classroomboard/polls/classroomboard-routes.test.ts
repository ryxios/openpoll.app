import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireApiKey: vi.fn(),
  createPoll: vi.fn(),
  getPoll: vi.fn(),
  setLocked: vi.fn(),
  resetPoll: vi.fn(),
  deletePoll: vi.fn(),
  publish: vi.fn()
}));

vi.mock('@/lib/api-auth', () => ({ requireApiKey: mocks.requireApiKey }));
vi.mock('@/lib/poll-service', () => ({
  createPollForUser: mocks.createPoll,
  getPollForUser: mocks.getPoll,
  setPollLockedForUser: mocks.setLocked,
  resetPollForUser: mocks.resetPoll,
  deletePollForUser: mocks.deletePoll
}));
vi.mock('@/lib/realtime', () => ({ publishPollUpdate: mocks.publish }));

import { POST as create } from './index';
import { DELETE as remove, GET as get } from './[shortId]/index';
import { POST as open } from './[shortId]/open';
import { POST as close } from './[shortId]/close';
import { POST as reset } from './[shortId]/reset';

const poll = {
  id: 10,
  shortId: 'poll-a',
  event: 'Lesson',
  question: 'Question?',
  isLocked: false,
  votes: 7,
  options: [
    { id: 1, pollId: 10, option: 'A', votes: 3 },
    { id: 2, pollId: 10, option: 'B', votes: 4 }
  ]
};

function makeRequest(method: string, body?: unknown): Request {
  return new Request('https://poll.example/api/classroomboard/polls/poll-a', {
    method,
    headers: {
      Authorization: 'Bearer op_test',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
}

function context(method: string, body?: unknown) {
  return {
    request: makeRequest(method, body),
    params: { shortId: 'poll-a' }
  } as never;
}

describe('Classroomboard poll routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireApiKey.mockResolvedValue({ userId: 'user-a', keyId: 'key-a' });
  });

  it('creates a poll with trimmed validated input and returns direct URLs', async () => {
    mocks.createPoll.mockResolvedValue(poll);
    const response = await create(
      context('POST', {
        event: ' Lesson ',
        question: ' Question? ',
        options: [' A ', ' B ']
      })
    );
    const payload = (await response.json()) as {
      urls: { voteUrl: string; resultsEmbedUrl: string };
    };

    expect(response.status).toBe(201);
    expect(mocks.createPoll).toHaveBeenCalledWith('user-a', {
      event: 'Lesson',
      question: 'Question?',
      options: ['A', 'B'],
      isLocked: false,
      questionType: 'choice',
      theme: 'default'
    });
    expect(payload.urls).toMatchObject({
      voteUrl: 'https://poll.example/poll/poll-a/vote',
      resultsEmbedUrl: 'https://poll.example/embed/poll/poll-a/results'
    });
  });

  it.each([
    { question: '', options: ['A', 'B'] },
    { question: 'Question?', options: ['A'] },
    { question: 'Question?', options: ['A', '   '] }
  ])('rejects an invalid create payload', async (body) => {
    const response = await create(context('POST', body));
    expect(response.status).toBe(400);
    expect(mocks.createPoll).not.toHaveBeenCalled();
  });

  it('returns an owned poll and hides a foreign poll as 404', async () => {
    mocks.getPoll.mockResolvedValueOnce(poll).mockResolvedValueOnce(undefined);
    expect((await get(context('GET'))).status).toBe(200);
    expect((await get(context('GET'))).status).toBe(404);
    expect(mocks.getPoll).toHaveBeenCalledWith('user-a', 'poll-a');
  });

  it('opens and closes only an owned poll and publishes after success', async () => {
    mocks.setLocked.mockResolvedValue(poll);
    expect((await open(context('POST'))).status).toBe(200);
    expect((await close(context('POST'))).status).toBe(200);
    expect(mocks.setLocked).toHaveBeenNthCalledWith(
      1,
      'user-a',
      'poll-a',
      false
    );
    expect(mocks.setLocked).toHaveBeenNthCalledWith(
      2,
      'user-a',
      'poll-a',
      true
    );
    expect(mocks.publish).toHaveBeenNthCalledWith(1, 'poll-a', 'poll_opened');
    expect(mocks.publish).toHaveBeenNthCalledWith(2, 'poll-a', 'poll_closed');

    mocks.setLocked.mockResolvedValue(undefined);
    expect((await open(context('POST'))).status).toBe(404);
    expect(mocks.publish).toHaveBeenCalledTimes(2);
  });

  it('resets an owned poll and emits poll_reset', async () => {
    mocks.resetPoll.mockResolvedValue({ ...poll, votes: 0 });
    const response = await reset(context('POST'));
    expect(response.status).toBe(200);
    expect(mocks.resetPoll).toHaveBeenCalledWith('user-a', 'poll-a');
    expect(mocks.publish).toHaveBeenCalledWith('poll-a', 'poll_reset');
  });

  it('deletes an owned poll and does not emit for a foreign poll', async () => {
    mocks.deletePoll.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await remove(context('DELETE'))).status).toBe(200);
    expect(mocks.publish).toHaveBeenCalledWith('poll-a', 'poll_deleted');
    expect((await remove(context('DELETE'))).status).toBe(404);
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });
});
