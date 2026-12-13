import { useEffect, useRef, useState, type FormEvent } from 'react';
import { bookTicketsApi } from '../../api/bookings.api';
import { getReadableApiError } from '../../api/client';
import type { BookingSummary } from '../../types/booking';
import type { EventItem } from '../../types/event';
import {
  calculateTotalCents,
  formatCurrencyCents,
  formatEventDateTime,
  isEventStarted,
} from '../../utils/format';
import { getCategoryBadgeClass } from '../../utils/theme';
import { Button } from '../ui/Button';
import { ErrorMessage } from '../ui/ErrorMessage';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export interface BookingModalProps {
  event: EventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBooked: (booking: BookingSummary) => void;
}

export function BookingModal({
  event,
  isOpen,
  onClose,
  onBooked,
}: BookingModalProps) {
  const [ticketsRaw, setTicketsRaw] = useState('1');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setTicketsRaw('1');
      setValidationError(null);
      setApiError(null);
      setSubmitting(false);
      inFlightRef.current = false;
    }
  }, [isOpen, event?.id]);

  if (!event) {
    return null;
  }

  const parsedTickets = /^\d+$/.test(ticketsRaw.trim())
    ? Number.parseInt(ticketsRaw.trim(), 10)
    : Number.NaN;
  const effectiveQty =
    Number.isInteger(parsedTickets) && parsedTickets > 0 ? parsedTickets : 0;
  const totalCents = calculateTotalCents(event.ticketPriceCents, effectiveQty);
  const eventUnavailable =
    event.availableSeats <= 0 || isEventStarted(event.startsAt);

  const adjustQuantity = (delta: number) => {
    const base = Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 1;
    const next = Math.min(Math.max(1, base + delta), Math.max(1, event.availableSeats));
    setTicketsRaw(String(next));
    setValidationError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (inFlightRef.current || submitting) {
      return;
    }

    setValidationError(null);
    setApiError(null);

    if (!/^\d+$/.test(ticketsRaw.trim())) {
      setValidationError('Number of tickets must be a whole positive integer');
      return;
    }

    const quantity = Number.parseInt(ticketsRaw.trim(), 10);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setValidationError('Ticket quantity must be at least 1');
      return;
    }

    if (quantity > event.availableSeats) {
      setValidationError(
        `Ticket quantity cannot exceed ${event.availableSeats} available seats`,
      );
      return;
    }

    if (isEventStarted(event.startsAt)) {
      setValidationError('This event has already started and can no longer be booked');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const response = await bookTicketsApi(event.id, { tickets: quantity });
      onBooked(response.booking);
    } catch (err) {
      setApiError(
        getReadableApiError(err, 'Unable to complete booking right now. Please try again.'),
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reserve Event Tickets">
      <div className="space-y-5">
        <div className="surface-panel rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-xs font-bold ${getCategoryBadgeClass(event.category)}`}
            >
              {event.category}
            </span>
            <span className="rounded border border-stroke-subtle bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
              {event.eventCode}
            </span>
          </div>
          <h3 className="mt-2.5 font-heading text-base font-extrabold text-ink-primary">
            {event.name}
          </h3>
          <p className="mt-1 text-xs text-ink-secondary">
            {event.venue} · {formatEventDateTime(event.startsAt)}
          </p>
          <div className="divider-dashed mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 text-sm">
            <span className="text-ink-secondary">
              Unit price:{' '}
              <strong className="tabular-nums text-ink-primary">
                {formatCurrencyCents(event.ticketPriceCents)}
              </strong>
            </span>
            <span className="font-bold tabular-nums text-status-success">
              {event.availableSeats} seats available
            </span>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {apiError && <ErrorMessage message={apiError} />}

          <div className="flex items-start gap-2.5">
            <div className="flex-1">
              <Input
                label="Number of tickets"
                type="number"
                min={1}
                max={event.availableSeats}
                step={1}
                value={ticketsRaw}
                error={validationError ?? undefined}
                onChange={(e) => setTicketsRaw(e.target.value)}
                disabled={eventUnavailable || submitting}
              />
            </div>
            <div className="mt-[28px] flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease tickets"
                disabled={eventUnavailable || submitting || effectiveQty <= 1}
                onClick={() => adjustQuantity(-1)}
                className="btn-primary-ink flex h-11 w-11 items-center justify-center rounded-full text-base font-bold transition-all disabled:cursor-not-allowed disabled:opacity-35"
              >
                −
              </button>
              <button
                type="button"
                aria-label="Increase tickets"
                disabled={eventUnavailable || submitting || effectiveQty >= event.availableSeats}
                onClick={() => adjustQuantity(1)}
                className="btn-primary-ink flex h-11 w-11 items-center justify-center rounded-full text-base font-bold transition-all disabled:cursor-not-allowed disabled:opacity-35"
              >
                +
              </button>
            </div>
          </div>

          <div className="surface-highlight flex items-center justify-between rounded-xl px-4 py-3.5 shadow-brutal-xs">
            <span className="text-sm font-bold text-ink-primary">
              Total payable
            </span>
            <span className="font-heading text-xl font-extrabold tabular-nums text-ink-primary">
              {formatCurrencyCents(totalCents)}
            </span>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-dashed border-stroke-dashed pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={submitting}
              disabled={eventUnavailable || submitting}
              className="w-full sm:w-auto"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
