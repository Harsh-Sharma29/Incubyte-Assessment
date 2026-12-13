import type { EventItem } from '../../types/event';
import {
  formatCurrencyCents,
  formatEventDateTime,
  isEventStarted,
} from '../../utils/format';
import { Button } from '../ui/Button';

export interface EventCardProps {
  event: EventItem;
  onBook?: (event: EventItem) => void;
}

function getAvailabilityBadge(availableSeats: number, started: boolean) {
  if (started) {
    return {
      label: 'Event Started',
      className: 'border-stroke bg-surface text-ink-secondary',
    };
  }
  if (availableSeats <= 0) {
    return {
      label: 'Sold Out',
      className: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
    };
  }
  if (availableSeats <= 10) {
    return {
      label: 'Low Seats',
      className: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
    };
  }
  return {
    label: 'Available',
    className: 'border-accent-primary/35 bg-accent-primary/15 text-accent-primary',
  };
}

export function EventCard({ event, onBook }: EventCardProps) {
  const started = isEventStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;
  const badge = getAvailabilityBadge(event.availableSeats, started);

  return (
    <article className="surface-card group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:border-accent-primary/45 hover:shadow-cyan-md">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-accent-primary/85 via-accent-secondary/75 to-transparent"
      />

      <div className="px-5 pt-5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-0.5 text-xs font-semibold text-accent-primary">
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium tracking-wider text-ink-secondary">
            {event.eventCode}
          </span>
        </div>
        <h2 className="mt-3 text-lg font-bold leading-snug tracking-tight text-ink-primary transition-colors group-hover:text-accent-primary">
          {event.name}
        </h2>
      </div>

      <div className="flex flex-1 flex-col justify-between px-5 pb-5">
        <dl className="space-y-2.5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <dt className="text-ink-secondary">Venue</dt>
            <dd className="text-right font-medium text-ink-primary">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-ink-secondary">Date &amp; Time</dt>
            <dd className="text-right tabular-nums text-ink-primary">
              {formatEventDateTime(event.startsAt)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-secondary">Ticket Price</dt>
            <dd className="text-base font-bold tabular-nums text-ink-primary">
              {formatCurrencyCents(event.ticketPriceCents)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-stroke pt-3">
            <dt className="text-ink-secondary">Availability</dt>
            <dd className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-xs font-medium tabular-nums text-ink-secondary">
                {event.availableSeats} seats available
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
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
