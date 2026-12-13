import type { EventItem } from '../../types/event';
import {
  formatCurrencyCents,
  formatEventDateTime,
  isEventStarted,
} from '../../utils/format';
import { getCategoryBadgeClass } from '../../utils/theme';
import { Button } from '../ui/Button';

export interface EventCardProps {
  event: EventItem;
  onBook?: (event: EventItem) => void;
}

function getAvailabilityBadge(availableSeats: number, started: boolean) {
  if (started) {
    return {
      label: 'Event Started',
      className: 'border-stroke bg-surface-secondary text-ink-secondary',
    };
  }
  if (availableSeats <= 0) {
    return {
      label: 'Sold Out',
      className: 'border-status-error bg-rose-50 text-status-error',
    };
  }
  if (availableSeats <= 10) {
    return {
      label: 'Low Seats',
      className: 'border-status-warning bg-amber-50 text-status-warning',
    };
  }
  return {
    label: 'Available',
    className: 'border-status-success bg-emerald-50 text-status-success',
  };
}

export function EventCard({ event, onBook }: EventCardProps) {
  const started = isEventStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;
  const badge = getAvailabilityBadge(event.availableSeats, started);
  const categoryClass = getCategoryBadgeClass(event.category);

  return (
    <article className="surface-card group flex h-full flex-col justify-between rounded-xl p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-brutal-sm sm:p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded border px-2 py-0.5 text-xs font-bold tracking-tight ${categoryClass}`}
          >
            {event.category}
          </span>
          <span className="rounded border border-stroke-subtle bg-surface-secondary px-2 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
            {event.eventCode}
          </span>
        </div>

        <h2 className="mt-3.5 font-heading text-lg font-extrabold leading-snug tracking-tight text-ink-primary">
          {event.name}
        </h2>
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between">
        <dl className="space-y-2.5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-ink-secondary">Venue</dt>
            <dd className="text-right font-semibold text-ink-primary">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-ink-secondary">Date &amp; Time</dt>
            <dd className="text-right tabular-nums text-ink-primary">
              {formatEventDateTime(event.startsAt)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="shrink-0 text-ink-secondary">Ticket Price</dt>
            <dd className="font-heading text-base font-extrabold tabular-nums text-ink-primary">
              {formatCurrencyCents(event.ticketPriceCents)}
            </dd>
          </div>
          <div className="divider-dashed flex flex-wrap items-center justify-between gap-2 pt-3">
            <dt className="text-ink-secondary">Availability</dt>
            <dd className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-xs font-semibold tabular-nums text-ink-secondary">
                {event.availableSeats} seats available
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-5 pt-1">
          <Button
            variant={bookingDisabled ? 'secondary' : 'primary'}
            disabled={bookingDisabled}
            title={
              started
                ? 'This event has already started'
                : soldOut
                  ? 'All seats are booked'
                  : undefined
            }
            onClick={() => onBook?.(event)}
            className="w-full"
          >
            Book Tickets
          </Button>
        </div>
      </div>
    </article>
  );
}
