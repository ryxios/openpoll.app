import { auth } from '../auth';
import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';

export type Context = {
  req: Request;
  resHeaders: Headers;
  user: unknown;
};

export async function createContext({
  req,
  resHeaders
}: FetchCreateContextFnOptions): Promise<Context> {
  const session = await auth.api.getSession({
    headers: req.headers
  });

  return { req, resHeaders, user: session?.user };
}
