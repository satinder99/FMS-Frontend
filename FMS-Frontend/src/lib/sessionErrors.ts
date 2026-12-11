// [FRONTEND · React] src/lib/sessionErrors.ts
// Decides what a FAILED "refresh my login" request means.
//
// Two very different things look alike from the outside:
//   - the server says "this login is over" (expired, revoked, account switched off): go to the login screen
//   - the server could not be reached or had a hiccup (it is restarting, no signal, rate limit, 5xx):
//     the login is still perfectly good. Wait a moment and try again; do NOT throw the user out.
import { ApiError } from './httpClient';

/** Answers from /refresh that really mean "this login is over". (Same list as the server's.) */
const SESSION_OVER_CODES = new Set([
  'MISSING_REFRESH_TOKEN',
  'INVALID_REFRESH_TOKEN',
  'REFRESH_TOKEN_EXPIRED',
  'TOKEN_REUSE_DETECTED',
  'SESSION_ABSOLUTE_LIMIT',
  'ACCOUNT_INACTIVE',
]);

export function isSessionOver(err: unknown): boolean {
  return err instanceof ApiError && SESSION_OVER_CODES.has(err.code);
}

/** Pauses between tries of a failed refresh: about 15 seconds in all, enough to ride out a server restart. */
export const REFRESH_RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `attempt`. If it fails for a reason other than "the login is over", waits and tries again, up to
 * REFRESH_RETRY_DELAYS_MS.length more times; after that the last error is thrown.
 */
export async function withRefreshRetry<T>(attempt: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await attempt();
    } catch (err) {
      if (isSessionOver(err) || i >= REFRESH_RETRY_DELAYS_MS.length) throw err;
      await sleep(REFRESH_RETRY_DELAYS_MS[i]);
    }
  }
}