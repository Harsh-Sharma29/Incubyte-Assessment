import { afterEach, describe, expect, it, vi } from 'vitest';
import { setStoredAccessToken } from '../api/client';
import { listEventsApi, searchEventsApi } from './events.api';

describe('events API serialization', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('calls GET /events for upcoming listing', async () => {
    setStoredAccessToken('jwt-token');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    globalThis.fetch = fetchMock;

    await listEventsApi();

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toMatch(/\/api\/events$/);
  });

  it('omits empty filters and encodes defined search query parameters', async () => {
    setStoredAccessToken('jwt-token');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    globalThis.fetch = fetchMock;

    await searchEventsApi({
      name: 'AI Summit',
      category: 'Conference',
      minPriceCents: 100000,
      maxPriceCents: 250000,
      venue: '',
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    const parsed = new URL(url);
    expect(parsed.pathname).toMatch(/\/api\/events\/search$/);
    expect(parsed.searchParams.get('name')).toBe('AI Summit');
    expect(parsed.searchParams.get('category')).toBe('Conference');
    expect(parsed.searchParams.get('minPriceCents')).toBe('100000');
    expect(parsed.searchParams.get('maxPriceCents')).toBe('250000');
    expect(parsed.searchParams.has('venue')).toBe(false);
  });
});
