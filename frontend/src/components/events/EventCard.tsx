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
      className: 'bg-slate-200 text-slate-700',
    };
  }
  if (availableSeats <= 0) {
    return {
      label: 'Sold Out',
      className: 'bg-rose-100 text-rose-800',
    };
  }
  if (availableSeats <= 10) {
    return {
      label: 'Low Seats',
      className: 'bg-amber-100 text-amber-800',
    };
  }
  return {
    label: 'Available',
    className: 'bg-emerald-100 text-emerald-800',
  };
}

export function EventCard({ event, onBook }: EventCardProps) {
  const started = isEventStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;
  const badge = getAvailabilityBadge(event.availableSeats, started);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 px-5 py-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
            {event.category}
          </span>
          <span className="font-mono text-xs font-semibold tracking-wider text-indigo-100">
            {event.eventCode}
          </span>
        </div>
        <h2 className="mt-2.5 text-lg font-bold leading-snug">{event.name}</h2>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <dl className="space-y-2.5 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-2">
            <dt className="font-medium text-slate-500">Venue</dt>
            <dd className="text-right font-medium text-slate-900">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-2">
            <dt className="font-medium text-slate-500">Date &amp; Time</dt>
            <dd className="text-right text-slate-900">
              {formatEventDateTime(event.startsAt)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="font-medium text-slate-500">Ticket Price</dt>
            <dd className="text-base font-bold text-slate-900">
              {formatCurrencyCents(event.ticketPriceCents)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <dt className="font-medium text-slate-500">Availability</dt>
            <dd className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-700">
                {event.availableSeats} seats available
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-5 pt-2">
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
