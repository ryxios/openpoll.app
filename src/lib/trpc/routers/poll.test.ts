import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeToPoll } from '@/lib/realtime';

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));

vi.mock('@/utils/db', () => ({
  db: { transaction }
}));

import { pollRouter } from './poll';

const context = {
  req: new Request('http://localhost/api/trpc'),
  resHeaders: new Headers(),
  user: undefined
};

describe('vote realtime publication', () => {
  beforeEach(() => {
    transaction.mockReset();
  });

  it('does not publish when the transaction fails', async () => {
    transaction.mockRejectedValueOnce(new Error('transaction failed'));
    const listener = vi.fn();
    const unsubscribe = subscribeToPoll('poll-a', listener);

    await expect(
      pollRouter.createCaller(context).vote({
        shortId: 'poll-a',
        optionIds: [1]
      })
    ).rejects.toThrow('transaction failed');

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('updates through the transaction before publishing one vote event', async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn(() => ({ where }));
    const update = vi.fn(() => ({ set }));
    const findFirst = vi.fn().mockResolvedValue({ id: 10 });
    transaction.mockImplementationOnce(async (callback) =>
      callback({
        query: { polls: { findFirst } },
        update
      })
    );
    const events = vi.fn();
    const unsubscribe = subscribeToPoll('poll-a', events);

    await pollRouter.createCaller(context).vote({
      shortId: 'poll-a',
      optionIds: [1, 2]
    });

    expect(findFirst).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledTimes(3);
    expect(events).toHaveBeenCalledOnce();
    expect(events).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'vote', pollId: 'poll-a' })
    );
    unsubscribe();
  });
});
