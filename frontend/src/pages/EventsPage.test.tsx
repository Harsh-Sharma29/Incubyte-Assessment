import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { ApiClientError, setStoredAccessToken } from '../api/client';
import * as eventsApi from '../api/events.api';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { EventItem } from '../types/event';
import { EventsPage } from './EventsPage';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

vi.mock('../api/events.api', () => ({
  listEventsApi: vi.fn(),
  searchEventsApi: vi.fn(),
}));

function buildSampleEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'TECH2027',
    name: 'AI Summit 2027',
    venue: 'Pragati Maidan, Delhi',
    category: 'Conference',
    startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPriceCents: 150000,
    totalSeats: 200,
    availableSeats: 45,
    createdById: 'admin-1',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderEventsPage() {
  return render(
    <MemoryRouter initialEntries={['/events']}>
      <ToastProvider>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('EventsPage (dashboard & search integration)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    setStoredAccessToken('valid-user-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'u-1', name: 'Harsh', email: 'harsh@example.com', role: 'USER' },
    });
  });

  it('displays loading skeleton first and renders event cards with INR prices and seat availability', async () => {
    let resolveEvents!: (res: { events: EventItem[] }) => void;
    vi.mocked(eventsApi.listEventsApi).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEvents = resolve;
        }),
    );

    renderEventsPage();

    expect(screen.getByRole('status', { name: /loading events/i })).toBeInTheDocument();

    resolveEvents({
      events: [
        buildSampleEvent(),
        buildSampleEvent({
          id: 'evt-2',
          eventCode: 'FREE101',
          name: 'Open Source Meetup',
          venue: 'Indiranagar, Bengaluru',
          category: 'Workshop',
          ticketPriceCents: 0,
          totalSeats: 50,
          availableSeats: 0,
        }),
      ],
    });

    await waitFor(() => {
      expect(screen.getByText('AI Summit 2027')).toBeInTheDocument();
    });

    expect(screen.getByText('TECH2027')).toBeInTheDocument();
    expect(screen.getByText('Pragati Maidan, Delhi')).toBeInTheDocument();
    expect(screen.getByText('Conference')).toBeInTheDocument();
    expect(screen.getByText('₹1,500.00')).toBeInTheDocument();
    expect(screen.getByText(/45 seats available/i)).toBeInTheDocument();

    expect(screen.getByText('Open Source Meetup')).toBeInTheDocument();
    expect(screen.getByText('₹0.00')).toBeInTheDocument();
    expect(screen.getByText('Sold Out')).toBeInTheDocument();
  });

  it('shows empty state when no upcoming events exist', async () => {
    vi.mocked(eventsApi.listEventsApi).mockResolvedValue({ events: [] });

    renderEventsPage();

    await waitFor(() => {
      expect(screen.getByText(/no upcoming events available/i)).toBeInTheDocument();
    });
  });

  it('renders API error state with retry action', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listEventsApi)
      .mockRejectedValueOnce(new ApiClientError(503, 'SERVICE_UNAVAILABLE', 'Database offline'))
      .mockResolvedValueOnce({ events: [buildSampleEvent()] });

    renderEventsPage();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Database offline');
    });

    await user.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('AI Summit 2027')).toBeInTheDocument();
    });
    expect(eventsApi.listEventsApi).toHaveBeenCalledTimes(2);
  });

  it('supports search by name, category, combined filters with INR-to-cents conversion, active filter indicator, and clear filters', async () => {
    const user = userEvent.setup();
    const initialEvent = buildSampleEvent();
    const filteredEvent = buildSampleEvent({
      id: 'evt-3',
      eventCode: 'JAZZ2027',
      name: 'Midnight Jazz Gala',
      venue: 'NCPA Mumbai',
      category: 'Concert',
      ticketPriceCents: 250000,
    });

    vi.mocked(eventsApi.listEventsApi).mockResolvedValue({ events: [initialEvent] });
    vi.mocked(eventsApi.searchEventsApi).mockResolvedValue({ events: [filteredEvent] });

    renderEventsPage();

    await waitFor(() => {
      expect(screen.getByText('AI Summit 2027')).toBeInTheDocument();
    });

    // Search by name alone
    await user.type(screen.getByLabelText(/search by name/i), 'Jazz');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.searchEventsApi).toHaveBeenCalledWith({
        name: 'Jazz',
      });
    });
    expect(screen.getByText('Midnight Jazz Gala')).toBeInTheDocument();
    expect(screen.getByText(/name:\s*jazz/i)).toBeInTheDocument();

    // Clear and submit combined filters (name, venue, category, dates, rupee min/max prices)
    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    await waitFor(() => {
      expect(eventsApi.listEventsApi).toHaveBeenCalledTimes(2);
    });

    await user.type(screen.getByLabelText(/search by name/i), 'Jazz');
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert');
    await user.type(screen.getByLabelText(/start date/i), '2027-01-01');
    await user.type(screen.getByLabelText(/end date/i), '2027-12-31');
    await user.type(screen.getByLabelText(/min price/i), '1500');
    await user.type(screen.getByLabelText(/max price/i), '3000.50');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.searchEventsApi).toHaveBeenLastCalledWith({
        name: 'Jazz',
        venue: 'Mumbai',
        category: 'Concert',
        startDate: '2027-01-01',
        endDate: '2027-12-31',
        minPriceCents: 150000,
        maxPriceCents: 300050,
      });
    });

    expect(screen.getByText('₹2,500.00')).toBeInTheDocument();
    expect(screen.getByText(/category:\s*concert/i)).toBeInTheDocument();
  });
});
