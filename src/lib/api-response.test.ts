import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiErrorResponse } from './api-response';

afterEach(() => vi.restoreAllMocks());

describe('apiErrorResponse', () => {
  it('does not write raw exception details to logs', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const response = apiErrorResponse(
      new Error('Failed query params: op_secret_api_key')
    );

    expect(response.status).toBe(500);
    expect(consoleError).toHaveBeenCalledWith(
      'Classroomboard API request failed'
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      'op_secret_api_key'
    );
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'The request could not be completed.'
      }
    });
  });
});
