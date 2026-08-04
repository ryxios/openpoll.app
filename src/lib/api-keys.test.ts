import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ transaction: vi.fn() }));

vi.mock('@/utils/db', () => ({ db: { transaction: mocks.transaction } }));

import { createApiKeyForUser } from './api-keys';

describe('hashed API key creation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the secret once and stores only its hash', async () => {
    const inserted: Array<Record<string, unknown>> = [];
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn(() => ({ where }));
    const update = vi.fn(() => ({ set }));
    const insert = vi.fn(() => ({
      values: vi.fn((value) => {
        inserted.push(value);
        return Promise.resolve();
      })
    }));
    mocks.transaction.mockImplementation((callback) =>
      callback({ update, insert })
    );

    const created = await createApiKeyForUser(
      'user-a',
      'Classroomboard MacBook',
      true
    );

    expect(created.apiKey).toMatch(/^op_[a-f0-9]{64}$/);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      userId: 'user-a',
      name: 'Classroomboard MacBook',
      keyPrefix: created.apiKey.slice(0, 11),
      keyHash: expect.stringMatching(/^[a-f0-9]{64}$/)
    });
    expect(inserted[0]?.keyHash).not.toBe(created.apiKey);
    expect(set).toHaveBeenCalledWith({ revokedAt: expect.any(Date) });
    expect(set).toHaveBeenCalledWith({ api_key: null });
  });
});
