import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  AUTH_TOKEN_STORAGE_KEY,
  apiRequest,
  clearStoredAccessToken,
  getApiBaseUrl,
  getStoredAccessToken,
  setStoredAccessToken,
  setUnauthorizedHandler,
} from './client';

describe('API client (centralized HTTP & auth error handling)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  it('uses configured VITE_API_BASE_URL fallback and attaches Bearer token for authenticated requests', async () => {
    setStoredAccessToken('jwt-test-token');

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    globalThis.fetch = fetchMock;

    const result = await apiRequest<{ ok: boolean }>('/events');

    expect(result).toEqual({ ok: true });
    expect(getStoredAccessToken()).toBe('jwt-test-token');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${getApiBaseUrl()}/events`);

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer jwt-test-token');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('normalizes 400, 403, 404, and 409 backend error payloads cleanly', async () => {
    const scenarios = [
      {
        status: 400,
        body: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: [{ field: 'email', message: 'Invalid email' }],
          },
        },
        expectedMessage: 'Validation failed',
      },
      {
        status: 403,
        body: { error: { code: 'FORBIDDEN', message: 'Admin access required', details: [] } },
        expectedMessage: 'Admin access required',
      },
      {
        status: 404,
        body: { error: { code: 'NOT_FOUND', message: 'Event not found', details: [] } },
        expectedMessage: 'Event not found',
      },
      {
        status: 409,
        body: { error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available', details: [] } },
        expectedMessage: 'Not enough seats available',
      },
    ];

    for (const scenario of scenarios) {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify(scenario.body), {
          status: scenario.status,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      await expect(apiRequest('/events')).rejects.toMatchObject({
        name: 'ApiClientError',
        status: scenario.status,
        code: scenario.body.error.code,
        message: scenario.expectedMessage,
      });
    }
  });

  it('clears stored token and notifies unauthorized handler on HTTP 401 when request used auth', async () => {
    setStoredAccessToken('expired-jwt');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Token expired', details: [] },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(ApiClientError);
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('shields raw internal 500 errors behind a user-safe message', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('Error: ECONNREFUSED 127.0.0.1:5432 secret-stack-trace', {
        status: 500,
        headers: { 'Content-Type': 'text/plain' },
      }),
    );

    try {
      await apiRequest('/events');
      expect.fail('Expected request to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiClientError);
      const apiErr = error as ApiClientError;
      expect(apiErr.status).toBe(500);
      expect(apiErr.message).not.toContain('5432');
      expect(apiErr.message).not.toContain('secret-stack-trace');
    } finally {
      clearStoredAccessToken();
    }
  });
});
