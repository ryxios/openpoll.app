import { apiKeys, user } from '@/models/schema';
import { db } from '@/utils/db';
import { and, eq, isNull } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { hashApiKey } from './api-auth';

function generateApiKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
  return `op_${secret}`;
}

export async function createApiKeyForUser(
  userId: string,
  name: string,
  revokeExisting = false
): Promise<{ apiKey: string; id: string; name: string; keyPrefix: string }> {
  const apiKey = generateApiKey();
  const id = nanoid();
  const keyHash = await hashApiKey(apiKey);
  const keyPrefix = apiKey.slice(0, 11);

  await db.transaction(async (tx) => {
    if (revokeExisting) {
      await tx
        .update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(eq(apiKeys.userId, userId), isNull(apiKeys.revokedAt)));
    }

    await tx.insert(apiKeys).values({ id, userId, name, keyHash, keyPrefix });

    // Rotating or creating a hashed key retires the user's legacy plaintext key.
    await tx.update(user).set({ api_key: null }).where(eq(user.id, userId));
  });

  return { apiKey, id, name, keyPrefix };
}
