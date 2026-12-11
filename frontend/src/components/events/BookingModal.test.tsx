import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.api';
import * as bookingsApi from '../../api/bookings.api';
import { ApiClientError, setStoredAccessToken } from '../../api/client';
import * as eventsApi from '../../api/events.api';
import { AuthProvider } from '../../context/AuthContext';
import { ToastProvider } from '../../context/ToastContext';
import { EventsPage } from '../../pages/EventsPage';
import type { EventItem } from '../../types/event';
import { BookingModal } from './BookingModal';
import { EventCard } from './EventCard';

vi.mock('../../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

vi.mock('../../api/events.api', () => ({
  listEventsApi: vi.fn(),
  searchEventsApi: vi.fn(),
}));

vi.mock('../../api/bookings.api', () => ({
  bookTicketsApi: vi.fn(),
  getMyBookingsApi: vi.fn(),
  cancelBookingApi: vi.fn(),
}));

function buildEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-book-1',
    eventCode: 'SUMMIT27',
    name: 'Global Tech Expo',
    venue: 'Hyderabad HITEX',
    category: 'Conference',
    startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPriceCents: 150099,
    totalSeats: 100,
    availableSeats: 5,
    createdById: 'admin-1',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('Ticket Booking Flow (EventCard & BookingModal)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    setStoredAccessToken('valid-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'u-1', name: 'Harsh', email: 'harsh@example.com', role: 'USER' },
    });
  });

  it('disables Book Tickets button for sold-out and already-started events', () => {
    const soldOutEvent = buildEvent({ availableSeats: 0 });
    const startedEvent = buildEvent({
      id: 'evt-started',
      startsAt: new Date(Date.now() - 60 * 1000).toISOString(),
      availableSeats: 20,
    });

    const { rerender } = render(<EventCard event={soldOutEvent} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();

    rerender(<EventCard event={startedEvent} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();
  });

  it('validates positive integer ticket quantity not exceeding availability and calculates integer minor-unit totals', async () => {
    const user = userEvent.setup();
    const event = buildEvent({ ticketPriceCents: 4999, availableSeats: 4 });
    const onBooked = vi.fn();
    const onClose = vi.fn();

    render(
      <BookingModal
        event={event}
        isOpen
        onClose={onClose}
        onBooked={onBooked}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Global Tech Expo')).toBeInTheDocument();
    expect(screen.getByText(/4 seats available/i)).toBeInTheDocument();

    const quantityInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(quantityInput);
    await user.type(quantityInput, '3');

    // 3 * 4999 cents = 14997 cents -> ₹149.97
    expect(screen.getByText('₹149.97')).toBeInTheDocument();

    // Exceed available seats -> inline error and no API call
    await user.clear(quantityInput);
    await user.type(quantityInput, '5');
    fireEvent.submit(quantityInput.closest('form')!);

    expect(screen.getByText(/cannot exceed 4 available seats/i)).toBeInTheDocument();
    expect(bookingsApi.bookTicketsApi).not.toHaveBeenCalled();

    // Zero/invalid input -> inline error
    await user.clear(quantityInput);
    await user.type(quantityInput, '0');
    fireEvent.submit(quantityInput.closest('form')!);

    expect(screen.getByText(/must be at least 1/i)).toBeInTheDocument();
    expect(bookingsApi.bookTicketsApi).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions while booking is in flight and handles INSUFFICIENT_SEATS conflicts', async () => {
    const user = userEvent.setup();
    const event = buildEvent({ availableSeats: 6 });

    let resolveBooking!: (val: Awaited<ReturnType<typeof bookingsApi.bookTicketsApi>>) => void;
    vi.mocked(bookingsApi.bookTicketsApi)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveBooking = resolve;
          }),
      )
      .mockRejectedValueOnce(
        new ApiClientError(409, 'INSUFFICIENT_SEATS', 'Not enough seats available'),
      );

    render(
      <BookingModal
        event={event}
        isOpen
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(bookingsApi.bookTicketsApi).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /booking/i })).toBeDisabled();

    resolveBooking({
      message: 'Tickets booked successfully',
      booking: {
        id: 'bk-1',
        eventId: event.id,
        tickets: 1,
        ticketPriceCents: event.ticketPriceCents,
        totalPriceCents: event.ticketPriceCents,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
      },
    });

    await waitFor(() => {
      expect(bookingsApi.bookTicketsApi).toHaveBeenCalledWith(event.id, { tickets: 1 });
    });

    // Test conflict rendering on second submission
    const userTwo = userEvent.setup();
    render(
      <BookingModal
        event={event}
        isOpen
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    await userTwo.click(screen.getAllByRole('button', { name: /confirm booking/i })[1]);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Not enough seats available');
    });
  });

  it('opens booking dialog from EventsPage, submits booking, shows success toast, and refreshes event availability', async () => {
    const user = userEvent.setup();
    const initialEvent = buildEvent({ availableSeats: 10, ticketPriceCents: 150000 });
    const updatedEvent = buildEvent({ availableSeats: 8, ticketPriceCents: 150000 });

    vi.mocked(eventsApi.listEventsApi)
      .mockResolvedValueOnce({ events: [initialEvent] })
      .mockResolvedValueOnce({ events: [updatedEvent] });

    vi.mocked(bookingsApi.bookTicketsApi).mockResolvedValue({
      message: 'Tickets booked successfully',
      booking: {
        id: 'bk-99',
        eventId: initialEvent.id,
        tickets: 2,
        ticketPriceCents: 150000,
        totalPriceCents: 300000,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={['/events']}>
        <ToastProvider>
          <AuthProvider>
            <EventsPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Global Tech Expo')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const quantityInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(quantityInput);
    await user.type(quantityInput, '2');

    expect(screen.getByText('₹3,000.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByText(/tickets booked/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/8 seats available/i)).toBeInTheDocument();
    });
  });
});
