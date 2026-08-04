export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function jsonResponse(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');

  return new Response(JSON.stringify(data), { ...init, headers });
}

export function jsonError(
  status: number,
  code: string,
  message: string
): Response {
  return jsonResponse({ error: { code, message } }, { status });
}

export function apiErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.code, error.message);
  }

  // Do not log raw exception details here: database errors may contain query
  // parameters, including a legacy plaintext API key.
  console.error('Classroomboard API request failed');
  return jsonError(
    500,
    'INTERNAL_ERROR',
    'The request could not be completed.'
  );
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid JSON body.');
  }
}
