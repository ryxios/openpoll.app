import { apiKeys, user } from '@/models/schema';
import { db } from '@/utils/db';
import { eq } from 'drizzle-orm';
import { ApiError } from './api-response';

export interface ApiAuthResult {
  userId: string;
  keyId: string;
}

export async function hashApiKey(apiKey: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(apiKey)
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

function readBearerToken(request: Request): string {
  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    throw new ApiError(401, 'UNAUTHORIZED', 'API key is required.');
  }

  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization.trim());
  if (!match?.[1]) {
    throw new ApiError(401, 'UNAUTHORIZED', 'A Bearer token is required.');
  }

  return match[1];
}

export async function requireApiKey(request: Request): Promise<ApiAuthResult> {
  const token = readBearerToken(request);
  const keyHash = await hashApiKey(token);
  const storedKey = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash)
  });

  if (storedKey) {
    if (storedKey.revokedAt) {
      throw new ApiError(403, 'FORBIDDEN', 'API key is disabled.');
    }

    await db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, storedKey.id));

    return { userId: storedKey.userId, keyId: storedKey.id };
  }

  // Compatibility path for installations created before hashed API keys.
  const legacyUser = await db.query.user.findFirst({
    where: eq(user.api_key, token)
  });
  if (legacyUser) {
    return { userId: legacyUser.id, keyId: `legacy:${legacyUser.id}` };
  }

  throw new ApiError(401, 'UNAUTHORIZED', 'API key is invalid.');
}
