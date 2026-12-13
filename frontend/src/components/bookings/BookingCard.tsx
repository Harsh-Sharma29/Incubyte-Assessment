import type { MyBookingItem } from '../../types/booking';
import {
  formatCurrencyCents,
  formatEventDateTime,
  isEventStarted,
} from '../../utils/format';
import { Button } from '../ui/Button';

export interface BookingCardProps {
  booking: MyBookingItem;
  onRequestCancel?: (booking: MyBookingItem) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  const isConfirmed = booking.status === 'CONFIRMED';
  const started = isEventStarted(booking.event.startsAt);
  const canCancel = isConfirmed && !started;

  return (
    <article className="surface-card rounded-2xl p-5 transition-all hover:border-accent-primary/35">
      <div className="flex flex-col gap-3 border-b border-stroke pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-0.5 text-xs font-semibold text-accent-primary">
              {booking.event.category}
            </span>
            <span className="font-mono text-xs font-medium text-ink-secondary">
              {booking.event.eventCode}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-ink-primary">
            {booking.event.name}
          </h2>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {booking.event.venue} · {formatEventDateTime(booking.event.startsAt)}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 self-start rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${
            isConfirmed
              ? 'border-accent-primary/35 bg-accent-primary/15 text-accent-primary'
              : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
          }`}
        >
          {booking.status}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs font-medium text-ink-secondary">Tickets</dt>
          <dd className="mt-1 font-semibold tabular-nums text-ink-primary">{booking.tickets}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-secondary">Unit Price Snapshot</dt>
          <dd className="mt-1 font-semibold tabular-nums text-ink-primary">
            {formatCurrencyCents(booking.ticketPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-secondary">Total Paid</dt>
          <dd className="mt-1 font-bold tabular-nums text-accent-primary">
            {formatCurrencyCents(booking.totalPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-secondary">Booked On</dt>
          <dd className="mt-1 tabular-nums text-ink-secondary">
            {formatEventDateTime(booking.bookedAt)}
          </dd>
        </div>
      </dl>

      {(booking.cancelledAt || canCancel || (isConfirmed && started)) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stroke pt-3.5">
          {booking.cancelledAt ? (
            <p className="text-xs font-medium text-rose-300">
              Cancelled at: {formatEventDateTime(booking.cancelledAt)}
            </p>
          ) : isConfirmed && started ? (
            <p className="text-xs text-ink-secondary">
              Event has already started; cancellation is no longer available.
            </p>
          ) : (
            <span className="text-xs font-medium text-accent-secondary">
              Eligible for full seat release before event start
            </span>
          )}

          {canCancel && onRequestCancel && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => onRequestCancel(booking)}
            >
              Cancel Booking
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
