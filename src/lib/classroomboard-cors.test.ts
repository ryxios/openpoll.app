import { afterEach, describe, expect, it } from 'vitest';
import {
  classroomboardPreflight,
  withClassroomboardCors
} from './classroomboard-cors';

const originalAllowedOrigins = process.env.CLASSROOMBOARD_ALLOWED_ORIGINS;
const originalPublicAllowedOrigins =
  process.env.PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS;

afterEach(() => {
  if (originalAllowedOrigins === undefined) {
    delete process.env.CLASSROOMBOARD_ALLOWED_ORIGINS;
  } else {
    process.env.CLASSROOMBOARD_ALLOWED_ORIGINS = originalAllowedOrigins;
  }

  if (originalPublicAllowedOrigins === undefined) {
    delete process.env.PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS;
  } else {
    process.env.PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS =
      originalPublicAllowedOrigins;
  }
});

function request(origin: string): Request {
  return new Request('http://localhost/api/classroomboard/polls', {
    headers: { Origin: origin }
  });
}

describe('Classroomboard CORS', () => {
  it.each([201, 400, 401, 403, 404])(
    'preserves the original %i response status',
    (status) => {
      process.env.CLASSROOMBOARD_ALLOWED_ORIGINS = 'app://obsidian.md';

      const response = withClassroomboardCors(
        request('app://obsidian.md'),
        new Response(null, { status })
      );

      expect(response.status).toBe(status);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'app://obsidian.md'
      );
    }
  );

  it('returns a 204 preflight response for an allowed origin', () => {
    process.env.CLASSROOMBOARD_ALLOWED_ORIGINS = 'http://localhost:27123';

    const response = classroomboardPreflight(request('http://localhost:27123'));

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      'http://localhost:27123'
    );
  });

  it('rejects a preflight from an unconfigured origin', () => {
    process.env.CLASSROOMBOARD_ALLOWED_ORIGINS = 'https://trusted.example';

    const response = classroomboardPreflight(
      request('https://untrusted.example')
    );

    expect(response.status).toBe(403);
    expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false);
  });
});
