import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBookingApi, getMyBookingsApi } from '../api/bookings.api';
import { getReadableApiError } from '../api/client';
import { BookingCard } from '../components/bookings/BookingCard';
import { AppLayout } from '../components/layout/AppLayout';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { Loader } from '../components/ui/Loader';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import type { MyBookingItem } from '../types/booking';
import { formatCurrencyCents } from '../utils/format';

export function MyBookingsPage() {
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<MyBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<MyBookingItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getMyBookingsApi();
      setBookings(response.bookings);
    } catch (err) {
      setError(getReadableApiError(err, 'Unable to load your bookings right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleOpenCancelModal = (booking: MyBookingItem) => {
    setCancelError(null);
    setBookingToCancel(booking);
  };

  const handleCloseCancelModal = () => {
    if (cancelling) {
      return;
    }
    setBookingToCancel(null);
    setCancelError(null);
  };

  const handleConfirmCancel = async () => {
    if (!bookingToCancel || cancelling) {
      return;
    }

    setCancelling(true);
    setCancelError(null);
    try {
      const response = await cancelBookingApi(bookingToCancel.id);
      const updated = response.booking;

      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingToCancel.id
            ? {
                ...item,
                status: updated.status,
                cancelledAt: updated.cancelledAt ?? new Date().toISOString(),
              }
            : item,
        ),
      );

      showToast({
        type: 'success',
        title: 'Booking cancelled',
        message: `${bookingToCancel.tickets} seat(s) returned to ${bookingToCancel.event.name}.`,
      });
      setBookingToCancel(null);
    } catch (err) {
      setCancelError(
        getReadableApiError(err, 'Unable to cancel booking right now. Please try again.'),
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Review ticket reservations, locked price snapshots, and manage upcoming cancellations.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex min-h-[40px] items-center justify-center self-start rounded-full border border-stroke bg-surface px-5 py-2 text-sm font-semibold text-ink-primary transition-colors hover:bg-footer sm:self-auto"
          >
            Browse Events
          </Link>
        </div>

        {loading ? (
          <Loader label="Loading your bookings..." />
        ) : error ? (
          <ErrorMessage
            message={error}
            onRetry={() => {
              void loadBookings();
            }}
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            description="When you book tickets for an upcoming event, your reservation and price snapshot will appear here."
            action={
              <Link
                to="/events"
                className="btn-primary-ink inline-flex min-h-[42px] items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-all"
              >
                Explore Upcoming Events
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onRequestCancel={handleOpenCancelModal}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(bookingToCancel)}
        onClose={handleCloseCancelModal}
        title="Confirm Booking Cancellation"
      >
        {bookingToCancel && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">
              Are you sure you want to cancel your booking of{' '}
              <strong className="text-ink-primary">{bookingToCancel.tickets}</strong> ticket(s) for{' '}
              <strong className="text-ink-primary">{bookingToCancel.event.name}</strong> (
              <span className="font-bold text-ink-primary">
                {formatCurrencyCents(bookingToCancel.totalPriceCents)}
              </span>
              )? Seats will be released immediately.
            </p>

            {cancelError && <ErrorMessage message={cancelError} />}

            <div className="flex flex-col-reverse gap-2 border-t border-dashed border-stroke-dashed pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={handleCloseCancelModal}
                disabled={cancelling}
                className="w-full sm:w-auto"
              >
                Keep Booking
              </Button>
              <Button
                variant="danger"
                isLoading={cancelling}
                onClick={() => {
                  void handleConfirmCancel();
                }}
                className="w-full sm:w-auto"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
