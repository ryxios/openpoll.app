import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findKey: vi.fn(),
  findUser: vi.fn(),
  where: vi.fn(),
  set: vi.fn()
}));

vi.mock('@/utils/db', () => ({
  db: {
    query: {
      apiKeys: { findFirst: mocks.findKey },
      user: { findFirst: mocks.findUser }
    },
    update: vi.fn(() => ({
      set: mocks.set.mockImplementation(() => ({ where: mocks.where }))
    }))
  }
}));

import { requireApiKey } from './api-auth';
import { ApiError } from './api-response';

function request(authorization?: string): Request {
  const headers = authorization ? { Authorization: authorization } : undefined;
  return new Request('http://localhost/api/classroomboard/polls', { headers });
}

async function expectApiError(promise: Promise<unknown>, status: number) {
  await expect(promise).rejects.toMatchObject({
    status
  } satisfies Partial<ApiError>);
}

describe('requireApiKey', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findKey.mockResolvedValue(undefined);
    mocks.findUser.mockResolvedValue(undefined);
    mocks.where.mockResolvedValue(undefined);
  });

  it('rejects a missing Authorization header', async () => {
    await expectApiError(requireApiKey(request()), 401);
  });

  it('rejects a malformed or invalid Bearer token', async () => {
    await expectApiError(requireApiKey(request('Basic abc')), 401);
    await expectApiError(requireApiKey(request('Bearer invalid')), 401);
  });

  it('rejects a revoked key with 403', async () => {
    mocks.findKey.mockResolvedValue({
      id: 'key-a',
      userId: 'user-a',
      revokedAt: new Date()
    });

    await expectApiError(requireApiKey(request('Bearer op_revoked')), 403);
  });

  it('returns the owner and records use for a valid hashed key', async () => {
    mocks.findKey.mockResolvedValue({
      id: 'key-a',
      userId: 'user-a',
      revokedAt: null
    });

    await expect(requireApiKey(request('Bearer op_valid'))).resolves.toEqual({
      userId: 'user-a',
      keyId: 'key-a'
    });
    expect(mocks.set).toHaveBeenCalledWith({ lastUsedAt: expect.any(Date) });
  });

  it('accepts a legacy user key during the migration window', async () => {
    mocks.findUser.mockResolvedValue({ id: 'user-legacy' });

    await expect(requireApiKey(request('Bearer op_legacy'))).resolves.toEqual({
      userId: 'user-legacy',
      keyId: 'legacy:user-legacy'
    });
  });
});
