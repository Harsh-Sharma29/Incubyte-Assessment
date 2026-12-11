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
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {event.category}
            </span>
            <span className="font-mono text-xs font-semibold text-slate-500">
              {event.eventCode}
            </span>
          </div>
          <h3 className="mt-2 text-base font-bold text-slate-900">{event.name}</h3>
          <p className="mt-1 text-xs text-slate-600">
            {event.venue} · {formatEventDateTime(event.startsAt)}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-sm">
            <span className="text-slate-600">
              Unit price:{' '}
              <strong className="text-slate-900">
                {formatCurrencyCents(event.ticketPriceCents)}
              </strong>
            </span>
            <span className="font-medium text-emerald-700">
              {event.availableSeats} seats available
            </span>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {apiError && <ErrorMessage message={apiError} />}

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

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">
              Total payable
            </span>
            <span className="text-lg font-bold text-indigo-950">
              {formatCurrencyCents(totalCents)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={submitting}
              disabled={eventUnavailable || submitting}
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
