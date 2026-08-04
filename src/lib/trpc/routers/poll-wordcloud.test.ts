import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pollResponses } from '@/models/schema';
import { subscribeToPoll } from '@/lib/realtime';

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock('@/utils/db', () => ({ db: { transaction } }));

import { pollRouter } from './poll';

const context = {
  req: new Request('http://localhost/api/trpc'),
  resHeaders: new Headers(),
  user: undefined
};

const poll = {
  id: 10,
  shortId: 'poll-a',
  questionType: 'wordcloud',
  isLocked: false,
  settingsJson: {
    maxWordsPerParticipant: 2,
    maxWordLength: 40,
    normalizeCase: true,
    trimWhitespace: true,
    allowDuplicateWordsPerParticipant: false,
    showImmediately: true
  },
  options: []
};

function transactionDb(existing: unknown[] = []) {
  const insertedValues = vi.fn().mockResolvedValue(undefined);
  const insert = vi.fn(() => ({ values: insertedValues }));
  const where = vi.fn().mockResolvedValue(undefined);
  const update = vi.fn(() => ({ set: vi.fn(() => ({ where })) }));
  transaction.mockImplementationOnce(async (callback) =>
    callback({
      query: {
        polls: { findFirst: vi.fn().mockResolvedValue(poll) },
        pollResponses: { findMany: vi.fn().mockResolvedValue(existing) }
      },
      insert,
      update
    })
  );
  return { insert, insertedValues, update };
}

describe('wordcloud submissions', () => {
  beforeEach(() => transaction.mockReset());

  it('stores one cleaned term and publishes a poll update', async () => {
    const db = transactionDb();
    const listener = vi.fn();
    const unsubscribe = subscribeToPoll('poll-a', listener);

    const result = await pollRouter.createCaller(context).submitResponse({
      shortId: 'poll-a',
      questionType: 'wordcloud',
      participantId: 'wc_12345678',
      word: '  Sichere   Bindung '
    });

    expect(db.insert).toHaveBeenCalledWith(pollResponses);
    expect(db.insertedValues).toHaveBeenCalledWith(
      expect.objectContaining({
        participantId: 'wc_12345678',
        textValue: 'Sichere Bindung',
        normalizedValue: 'sichere bindung'
      })
    );
    expect(result.wordcloud).toMatchObject({ remaining: 1 });
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'poll_updated' })
    );
    unsubscribe();
  });

  it('rejects submissions after the browser limit is reached', async () => {
    const existing = [
      { textValue: 'A', normalizedValue: 'a' },
      { textValue: 'B', normalizedValue: 'b' }
    ];
    const db = transactionDb(existing);
    await expect(
      pollRouter.createCaller(context).submitResponse({
        shortId: 'poll-a',
        questionType: 'wordcloud',
        participantId: 'wc_12345678',
        word: 'C'
      })
    ).rejects.toThrow('maximale Anzahl');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('rejects a normalized duplicate for the same browser', async () => {
    const db = transactionDb([
      { textValue: 'Bindung', normalizedValue: 'bindung' }
    ]);
    await expect(
      pollRouter.createCaller(context).submitResponse({
        shortId: 'poll-a',
        questionType: 'wordcloud',
        participantId: 'wc_12345678',
        word: 'bindung!'
      })
    ).rejects.toThrow('bereits eingereicht');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it.each(['   ', 'x'.repeat(41)])(
    'rejects invalid word input %j',
    async (word) => {
      const db = transactionDb();
      await expect(
        pollRouter.createCaller(context).submitResponse({
          shortId: 'poll-a',
          questionType: 'wordcloud',
          participantId: 'wc_12345678',
          word
        })
      ).rejects.toThrow();
      expect(db.insert).not.toHaveBeenCalled();
    }
  );
});
