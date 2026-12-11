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
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {booking.event.category}
            </span>
            <span className="font-mono text-xs font-semibold text-slate-500">
              {booking.event.eventCode}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-bold text-slate-900">
            {booking.event.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            {booking.event.venue} · {formatEventDateTime(booking.event.startsAt)}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 self-start rounded-full px-3 py-1 text-xs font-bold tracking-wide ${
            isConfirmed
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-rose-100 text-rose-800'
          }`}
        >
          {booking.status}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs font-medium text-slate-500">Tickets</dt>
          <dd className="mt-0.5 font-semibold text-slate-900">{booking.tickets}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Unit Price Snapshot</dt>
          <dd className="mt-0.5 font-semibold text-slate-900">
            {formatCurrencyCents(booking.ticketPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Total Paid</dt>
          <dd className="mt-0.5 font-bold text-slate-900">
            {formatCurrencyCents(booking.totalPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Booked On</dt>
          <dd className="mt-0.5 text-slate-700">
            {formatEventDateTime(booking.bookedAt)}
          </dd>
        </div>
      </dl>

      {(booking.cancelledAt || canCancel || (isConfirmed && started)) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          {booking.cancelledAt ? (
            <p className="text-xs font-medium text-rose-700">
              Cancelled at: {formatEventDateTime(booking.cancelledAt)}
            </p>
          ) : isConfirmed && started ? (
            <p className="text-xs text-slate-500">
              Event has already started; cancellation is no longer available.
            </p>
          ) : (
            <span className="text-xs text-slate-500">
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
