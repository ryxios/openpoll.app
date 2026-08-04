function allowedOrigins(): Set<string> {
  const value =
    process.env.CLASSROOMBOARD_ALLOWED_ORIGINS ||
    process.env.PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS ||
    '';

  return new Set(
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

export function withClassroomboardCors(
  request: Request,
  response: Response
): Response {
  const origin = request.headers.get('Origin');
  if (!origin || !allowedOrigins().has(origin)) return response;

  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.append('Vary', 'Origin');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export function classroomboardPreflight(request: Request): Response {
  const origin = request.headers.get('Origin');
  if (!origin || !allowedOrigins().has(origin)) {
    return new Response(null, { status: 403 });
  }

  return withClassroomboardCors(request, new Response(null, { status: 204 }));
}
