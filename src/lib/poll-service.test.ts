import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pollOptions, pollResponses, polls } from '@/models/schema';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  remove: vi.fn()
}));

vi.mock('@/utils/db', () => ({
  db: {
    transaction: mocks.transaction,
    query: { polls: { findFirst: mocks.findFirst } },
    update: mocks.update
  }
}));

import {
  deletePollForUser,
  resetPollForUser,
  setPollLockedForUser
} from './poll-service';

describe('owner-scoped poll service transactions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reports a lock change only when the owner-scoped update returns a row', async () => {
    const returning = vi
      .fn()
      .mockResolvedValueOnce([{ id: 10, shortId: 'poll-a', isLocked: true }])
      .mockResolvedValueOnce([]);
    const where = vi.fn(() => ({ returning }));
    const set = vi.fn(() => ({ where }));
    mocks.update.mockImplementation(() => ({ set }));

    await expect(
      setPollLockedForUser('user-a', 'poll-a', true)
    ).resolves.toMatchObject({ shortId: 'poll-a', isLocked: true });
    await expect(
      setPollLockedForUser('user-a', 'missing', false)
    ).resolves.toBeUndefined();

    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(set).toHaveBeenNthCalledWith(1, { isLocked: true });
    expect(set).toHaveBeenNthCalledWith(2, { isLocked: false });
    expect(returning).toHaveBeenCalledTimes(2);
  });

  it("resets the poll total and only that poll's option rows", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn(() => ({ where }));
    const update = vi.fn(() => ({ set }));
    const remove = vi.fn(() => ({ where }));
    const findFirst = vi.fn().mockResolvedValue({
      id: 10,
      shortId: 'poll-a',
      creatorId: 'user-a',
      votes: 9
    });
    mocks.transaction.mockImplementation((callback) =>
      callback({ query: { polls: { findFirst } }, update, delete: remove })
    );

    await expect(resetPollForUser('user-a', 'poll-a')).resolves.toMatchObject({
      id: 10,
      votes: 0
    });
    expect(update).toHaveBeenNthCalledWith(1, pollOptions);
    expect(update).toHaveBeenNthCalledWith(2, polls);
    expect(set).toHaveBeenNthCalledWith(1, { votes: 0 });
    expect(set).toHaveBeenNthCalledWith(2, { votes: 0 });
    expect(where).toHaveBeenCalledTimes(3);
    expect(remove).toHaveBeenCalledWith(pollResponses);
  });

  it('changes nothing when the poll is not owned by the user', async () => {
    const update = vi.fn();
    const remove = vi.fn();
    mocks.transaction.mockImplementation((callback) =>
      callback({
        query: { polls: { findFirst: vi.fn().mockResolvedValue(undefined) } },
        update,
        delete: remove
      })
    );

    await expect(
      resetPollForUser('user-a', 'foreign')
    ).resolves.toBeUndefined();
    await expect(deletePollForUser('user-a', 'foreign')).resolves.toBe(false);
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes option rows before deleting the owned poll', async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const remove = vi.fn(() => ({ where }));
    mocks.transaction.mockImplementation((callback) =>
      callback({
        query: {
          polls: {
            findFirst: vi.fn().mockResolvedValue({
              id: 10,
              shortId: 'poll-a',
              creatorId: 'user-a'
            })
          }
        },
        delete: remove
      })
    );

    await expect(deletePollForUser('user-a', 'poll-a')).resolves.toBe(true);
    expect(remove).toHaveBeenNthCalledWith(1, pollOptions);
    expect(remove).toHaveBeenNthCalledWith(2, pollResponses);
    expect(remove).toHaveBeenNthCalledWith(3, polls);
  });
});
