import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import * as bookingsApi from '../api/bookings.api';
import { ApiClientError, setStoredAccessToken } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { MyBookingItem } from '../types/booking';
import { MyBookingsPage } from './MyBookingsPage';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

vi.mock('../api/bookings.api', () => ({
  bookTicketsApi: vi.fn(),
  getMyBookingsApi: vi.fn(),
  cancelBookingApi: vi.fn(),
}));

function buildBooking(overrides: Partial<MyBookingItem> = {}): MyBookingItem {
  return {
    id: 'bk-1',
    eventId: 'evt-1',
    tickets: 2,
    ticketPriceCents: 150000,
    totalPriceCents: 300000,
    bookedAt: '2026-12-05T10:00:00.000Z',
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      eventCode: 'AI2027',
      name: 'AI Conference',
      venue: 'Delhi',
      category: 'Conference',
      startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
    ...overrides,
  };
}

function renderMyBookingsPage() {
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <ToastProvider>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('MyBookingsPage (booking history & cancellation UI)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    setStoredAccessToken('valid-user-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'u-1', name: 'Harsh', email: 'harsh@example.com', role: 'USER' },
    });
  });

  it('renders loading indicator, empty state when user has no bookings, and error retry state', async () => {
    const user = userEvent.setup();
    let resolveFirst!: (val: { bookings: MyBookingItem[] }) => void;

    vi.mocked(bookingsApi.getMyBookingsApi)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_SERVER_ERROR', 'Server busy'))
      .mockResolvedValueOnce({ bookings: [] });

    renderMyBookingsPage();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveFirst({ bookings: [] });
    await waitFor(() => {
      expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
    });

    // Retry flow test via direct second mount
    renderMyBookingsPage();
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Server busy');
    });
    await user.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => {
      expect(bookingsApi.getMyBookingsApi).toHaveBeenCalledTimes(3);
    });
  });

  it('displays confirmed and cancelled bookings with price snapshots and shows Cancel only for eligible upcoming confirmed bookings', async () => {
    const futureConfirmed = buildBooking({ id: 'bk-eligible' });
    const pastConfirmed = buildBooking({
      id: 'bk-started',
      event: {
        eventCode: 'PAST2026',
        name: 'Past Hackathon',
        venue: 'Pune',
        category: 'Tech',
        startsAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      },
    });
    const cancelledBooking = buildBooking({
      id: 'bk-cancelled',
      tickets: 1,
      ticketPriceCents: 200000,
      totalPriceCents: 200000,
      status: 'CANCELLED',
      cancelledAt: '2026-12-06T12:00:00.000Z',
      event: {
        eventCode: 'ROCK2027',
        name: 'Rock Arena',
        venue: 'Mumbai',
        category: 'Concert',
        startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    vi.mocked(bookingsApi.getMyBookingsApi).mockResolvedValue({
      bookings: [futureConfirmed, pastConfirmed, cancelledBooking],
    });

    renderMyBookingsPage();

    await waitFor(() => {
      expect(screen.getByText('AI Conference')).toBeInTheDocument();
    });

    expect(screen.getByText('AI2027')).toBeInTheDocument();
    expect(screen.getByText('Past Hackathon')).toBeInTheDocument();
    expect(screen.getByText('Rock Arena')).toBeInTheDocument();
    expect(screen.getAllByText('₹1,500.00')).toHaveLength(2);
    expect(screen.getAllByText('₹3,000.00')).toHaveLength(2);
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.getByText(/cancelled at/i)).toBeInTheDocument();

    // Only the single future CONFIRMED booking should display a Cancel Booking button
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('requires confirmation before cancelling, updates booking status on success, and surfaces API cancellation errors', async () => {
    const user = userEvent.setup();
    const booking = buildBooking({ id: 'bk-cancel-me' });

    vi.mocked(bookingsApi.getMyBookingsApi).mockResolvedValue({
      bookings: [booking],
    });
    vi.mocked(bookingsApi.cancelBookingApi)
      .mockRejectedValueOnce(
        new ApiClientError(409, 'EVENT_ALREADY_STARTED', 'Cannot cancel a booking after the event has started'),
      )
      .mockResolvedValueOnce({
        message: 'Booking cancelled successfully',
        booking: {
          id: booking.id,
          eventId: booking.eventId,
          tickets: booking.tickets,
          ticketPriceCents: booking.ticketPriceCents,
          totalPriceCents: booking.totalPriceCents,
          status: 'CANCELLED',
          bookedAt: booking.bookedAt,
          cancelledAt: '2026-12-08T10:00:00.000Z',
        },
      });

    renderMyBookingsPage();

    await waitFor(() => {
      expect(screen.getByText('AI Conference')).toBeInTheDocument();
    });

    // Open confirm modal -> API conflict attempt first
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot cancel a booking after the event has started',
      );
    });
    expect(bookingsApi.cancelBookingApi).toHaveBeenCalledWith('bk-cancel-me');

    // Retry confirmation -> succeeds
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(screen.getByText(/booking cancelled/i)).toBeInTheDocument();
  });
});
