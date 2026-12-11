// [FRONTEND · React] src/lib/apiClient.ts   (YOUR EXISTING FILE: apiUpload/apiDownload/apiOpen at the bottom; a failed refresh no longer logs out unless the login is really over)
// lib/apiClient.ts — for AUTHENTICATED app endpoints (drivers, orders,
// documents, etc. — everything behind requireAuth on the backend).
//
// This is the module that actually needed the store to be reachable
// outside a component — it reads the current access token via
// getAuthState() (a plain function call, not a hook) and attaches it
// as `Authorization: Bearer <token>` on every request.
//
// It also handles the case Context had no clean answer for either: an
// access token expiring mid-session. On a 401, it silently calls
// /refresh once, updates the store, and retries the original request
// — the caller never sees the expiry, same as the AuthProvider
// bootstrap does on page load, just mid-session instead of on mount.

import { request, ApiError, API_BASE_URL } from './httpClient';
import { authApi } from './authApi';
import { getAuthState } from '../store/authStore';
import { isSessionOver, withRefreshRetry } from './sessionErrors';

// Dedupes concurrent 401s: if five requests fail at once because the
// token just expired, this ensures only ONE /refresh call fires, and
// all five wait on that same promise instead of racing each other —
// the same class of problem as the multi-tab refresh race, just
// within a single tab.
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = withRefreshRetry(() => authApi.refresh())
      .then((res) => {
        getAuthState().setAccessToken(res.accessToken);
        return res.accessToken;
      })
      .catch((err) => {
        // Only a clear "your login is over" answer ends the session. A server that is restarting, a dropped
        // connection or a rate limit just makes THIS request fail; the login stays, and the next request tries again.
        if (isSessionOver(err)) getAuthState().clearSession();
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiClient<T>(path: string, options: RequestInit = {}, _isRetry = false): Promise<T> {
  const { accessToken } = getAuthState();

  try {
    return await request<T>(path, {
      ...options,
      headers: {
        ...(options.headers ?? {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });
  } catch (err) {
    const isExpiredAccessToken =
      err instanceof ApiError && err.status === 401 && err.code === 'ACCESS_TOKEN_EXPIRED';

    // Only retry ONCE — if the retried request 401s again, something
    // else is wrong (e.g. the refresh also failed to actually fix it),
    // and retrying forever would loop.
    if (isExpiredAccessToken && !_isRetry) {
      await refreshAccessToken();
      return apiClient<T>(path, options, true);
    }

    throw err;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Files. Same Bearer token and the same one silent refresh as apiClient, but the body is not JSON:
//  - upload: the browser must set the multipart Content-Type itself (it adds the boundary), so unlike
//    request() in httpClient we must NOT send "Content-Type: application/json".
//  - download: the answer is a file, saved through a temporary link.
// ---------------------------------------------------------------------------------------------------------

async function authedFetch(path: string, init: RequestInit, isRetry = false): Promise<Response> {
  const { accessToken } = getAuthState();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...init,
      headers: { ...(init.headers ?? {}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    });
  } catch {
    // fetch itself failed: no signal, server down, request blocked... (common for a driver on the road)
    throw new ApiError('Could not reach the server. Check your connection and try again.', 'NETWORK_ERROR', 0);
  }

  if (res.status === 401 && !isRetry) {
    const body = (await res.clone().json().catch(() => null)) as { code?: string } | null;
    if (body?.code === 'ACCESS_TOKEN_EXPIRED') {
      await refreshAccessToken();
      return authedFetch(path, init, true);
    }
  }
  return res;
}

async function failureFrom(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
  return new ApiError(body?.error ?? 'Request failed', body?.code ?? 'UNKNOWN_ERROR', res.status);
}

/** POST a multipart form (a file) and read the JSON answer. */
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const res = await authedFetch(path, { method: 'POST', body: form });
  if (!res.ok) throw await failureFrom(res);
  return (await res.json()) as T;
}

/** GET a file and save it to the computer under `filename`. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const res = await authedFetch(path, { method: 'GET' });
  if (!res.ok) throw await failureFrom(res);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** GET a PDF and show it in a new browser tab (nothing is saved). The tab is opened first so pop-up blockers allow it. */
export async function apiOpen(path: string): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const res = await authedFetch(path, { method: 'GET' });
    if (!res.ok) throw await failureFrom(res);
    const url = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = url;
    else window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

// Re-exported for convenience so callers don't need two import lines.
export { ApiError, API_BASE_URL };
