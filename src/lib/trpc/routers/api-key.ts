import { authenticatedProcedure, router } from '../root';
import { apiKeys } from '@/models/schema';
import { db } from '@/utils/db';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { createApiKeyForUser } from '@/lib/api-keys';

export const apiKeyRouter = router({
  get: authenticatedProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;

    const key = await db.query.apiKeys.findFirst({
      where: and(eq(apiKeys.userId, ctx.user.id), isNull(apiKeys.revokedAt)),
      orderBy: desc(apiKeys.createdAt)
    });

    return key
      ? {
          keyPrefix: key.keyPrefix,
          name: key.name,
          createdAt: key.createdAt.toISOString()
        }
      : null;
  }),
  rotate: authenticatedProcedure.mutation(async ({ ctx }) => {
    if (!ctx.user) return;
    return createApiKeyForUser(ctx.user.id, 'OpenPoll settings', true);
  })
});
