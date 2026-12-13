import { useCallback, useEffect, useState } from 'react';
import { getReadableApiError } from '../api/client';
import { listEventsApi, searchEventsApi } from '../api/events.api';
import { BookingModal } from '../components/events/BookingModal';
import { EventCard } from '../components/events/EventCard';
import { EventFilters } from '../components/events/EventFilters';
import { AppLayout } from '../components/layout/AppLayout';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { SkeletonCardGrid } from '../components/ui/Loader';
import { useToast } from '../context/ToastContext';
import type { EventItem, EventSearchFilters } from '../types/event';
import { formatCurrencyCents } from '../utils/format';

function hasAnyFilter(filters: EventSearchFilters): boolean {
  return Boolean(
    filters.name ||
      filters.venue ||
      filters.category ||
      filters.startDate ||
      filters.endDate ||
      filters.minPriceCents !== undefined ||
      filters.maxPriceCents !== undefined,
  );
}

export function EventsPage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [knownCategories, setKnownCategories] = useState<string[]>([]);
  const [activeFilters, setActiveFilters] = useState<EventSearchFilters>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async (filters: EventSearchFilters = {}) => {
    setLoading(true);
    setError(null);
    try {
      const response = hasAnyFilter(filters)
        ? await searchEventsApi(filters)
        : await listEventsApi();
      setEvents(response.events);
      setKnownCategories((prev) => {
        const merged = new Map<string, string>();
        for (const entry of [...prev, ...response.events.map((item) => item.category)]) {
          const trimmed = entry.trim();
          if (trimmed && !merged.has(trimmed.toLowerCase())) {
            merged.set(trimmed.toLowerCase(), trimmed);
          }
        }
        return Array.from(merged.values());
      });
    } catch (err) {
      setError(getReadableApiError(err, 'Unable to load events right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents({});
  }, [loadEvents]);

  const handleSearch = (filters: EventSearchFilters) => {
    setActiveFilters(filters);
    void loadEvents(filters);
  };

  const handleClearFilters = () => {
    setActiveFilters({});
    void loadEvents({});
  };

  const filteredMode = hasAnyFilter(activeFilters);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Upcoming Events
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Discover live events and reserve seats with instant atomic confirmation.
            </p>
          </div>
          {!loading && !error && (
            <p className="self-start rounded-full border border-stroke bg-accent-primary px-3.5 py-1.5 text-xs font-bold tabular-nums text-ink-primary shadow-brutal-xs sm:self-auto">
              Showing {events.length} {events.length === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>

        <EventFilters
          activeFilters={activeFilters}
          availableCategories={knownCategories}
          loading={loading}
          onSearch={handleSearch}
          onClear={handleClearFilters}
        />

        {loading ? (
          <SkeletonCardGrid />
        ) : error ? (
          <ErrorMessage
            message={error}
            onRetry={() => {
              void loadEvents(activeFilters);
            }}
          />
        ) : events.length === 0 ? (
          <EmptyState
            title={
              filteredMode
                ? 'No matching events found'
                : 'No upcoming events available'
            }
            description={
              filteredMode
                ? 'Try widening your search criteria or clearing active filters.'
                : 'Check back soon for newly scheduled events.'
            }
            action={
              filteredMode ? (
                <Button variant="secondary" onClick={handleClearFilters}>
                  Reset Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((eventItem) => (
              <EventCard
                key={eventItem.id}
                event={eventItem}
                onBook={(eventToBook) => setSelectedEvent(eventToBook)}
              />
            ))}
          </div>
        )}
      </div>

      <BookingModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        onBooked={(booking) => {
          showToast({
            type: 'success',
            title: 'Tickets booked!',
            message: `Reserved ${booking.tickets} ticket(s) (${formatCurrencyCents(booking.totalPriceCents)}).`,
          });
          setSelectedEvent(null);
          void loadEvents(activeFilters);
        }}
      />
    </AppLayout>
  );
}
