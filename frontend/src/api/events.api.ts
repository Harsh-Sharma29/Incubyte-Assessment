import { apiRequest } from './client';
import type { EventSearchFilters, EventsListResponse } from '../types/event';

export async function listEventsApi(): Promise<EventsListResponse> {
  return apiRequest<EventsListResponse>('/events', {
    method: 'GET',
  });
}

export async function searchEventsApi(
  filters: EventSearchFilters,
): Promise<EventsListResponse> {
  const params = new URLSearchParams();

  if (filters.name?.trim()) {
    params.set('name', filters.name.trim());
  }
  if (filters.venue?.trim()) {
    params.set('venue', filters.venue.trim());
  }
  if (filters.category?.trim()) {
    params.set('category', filters.category.trim());
  }
  if (filters.startDate?.trim()) {
    params.set('startDate', filters.startDate.trim());
  }
  if (filters.endDate?.trim()) {
    params.set('endDate', filters.endDate.trim());
  }
  if (filters.minPriceCents !== undefined) {
    params.set('minPriceCents', String(filters.minPriceCents));
  }
  if (filters.maxPriceCents !== undefined) {
    params.set('maxPriceCents', String(filters.maxPriceCents));
  }

  const query = params.toString();
  const path = query ? `/events/search?${query}` : '/events/search';

  return apiRequest<EventsListResponse>(path, {
    method: 'GET',
  });
}
