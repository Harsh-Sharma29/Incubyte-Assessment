import type { MyBookingItem } from '../../types/booking';
import {
  formatCurrencyCents,
  formatEventDateTime,
  isEventStarted,
} from '../../utils/format';
import { getCategoryBadgeClass } from '../../utils/theme';
import { Button } from '../ui/Button';

export interface BookingCardProps {
  booking: MyBookingItem;
  onRequestCancel?: (booking: MyBookingItem) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  const isConfirmed = booking.status === 'CONFIRMED';
  const started = isEventStarted(booking.event.startsAt);
  const canCancel = isConfirmed && !started;
  const categoryClass = getCategoryBadgeClass(booking.event.category);

  return (
    <article className="surface-card rounded-xl p-4 transition-all duration-150 hover:shadow-brutal-sm sm:p-5">
      <div className="flex flex-col gap-3 border-b border-dashed border-stroke-dashed pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs font-bold ${categoryClass}`}>
              {booking.event.category}
            </span>
            <span className="rounded border border-stroke-subtle bg-surface-secondary px-2 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
              {booking.event.eventCode}
            </span>
          </div>
          <h2 className="mt-2.5 font-heading text-lg font-extrabold tracking-tight text-ink-primary">
            {booking.event.name}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {booking.event.venue} · {formatEventDateTime(booking.event.startsAt)}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 self-start rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${
            isConfirmed
              ? 'border-status-success bg-emerald-50 text-status-success'
              : 'border-status-error bg-rose-50 text-status-error'
          }`}
        >
          {booking.status}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3.5 text-sm lg:grid-cols-4">
        <div>
          <dt className="text-xs font-semibold text-ink-secondary">Tickets</dt>
          <dd className="mt-1 font-bold tabular-nums text-ink-primary">{booking.tickets}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-secondary">Unit Price Snapshot</dt>
          <dd className="mt-1 font-bold tabular-nums text-ink-primary">
            {formatCurrencyCents(booking.ticketPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-secondary">Total Paid</dt>
          <dd className="mt-1 font-heading font-extrabold tabular-nums text-ink-primary">
            {formatCurrencyCents(booking.totalPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-secondary">Booked On</dt>
          <dd className="mt-1 tabular-nums text-ink-secondary">
            {formatEventDateTime(booking.bookedAt)}
          </dd>
        </div>
      </dl>

      {(booking.cancelledAt || canCancel || (isConfirmed && started)) && (
        <div className="divider-dashed mt-4 flex flex-wrap items-center justify-between gap-3 pt-3.5">
          {booking.cancelledAt ? (
            <p className="text-xs font-semibold text-status-error">
              Cancelled at: {formatEventDateTime(booking.cancelledAt)}
            </p>
          ) : isConfirmed && started ? (
            <p className="text-xs text-ink-secondary">
              Event has already started; cancellation is no longer available.
            </p>
          ) : (
            <span className="rounded border border-stroke bg-accent-butter px-2.5 py-0.5 text-xs font-semibold text-ink-primary">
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
