import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { ApiClientError, setStoredAccessToken } from '../api/client';
import * as eventsApi from '../api/events.api';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AdminRoute } from '../routes/AdminRoute';
import type { EventItem } from '../types/event';
import { AdminEventsPage } from './AdminEventsPage';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

vi.mock('../api/events.api', () => ({
  listEventsApi: vi.fn(),
  searchEventsApi: vi.fn(),
  createEventApi: vi.fn(),
  updateEventApi: vi.fn(),
  deleteEventApi: vi.fn(),
  addSeatsApi: vi.fn(),
}));

function buildAdminEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-admin-1',
    eventCode: 'DEVOPS27',
    name: 'DevOps Days 2027',
    venue: 'Pune Convention Center',
    category: 'Workshop',
    startsAt: '2027-07-12T10:00:00.000Z',
    ticketPriceCents: 150000,
    totalSeats: 100,
    availableSeats: 70,
    createdById: 'admin-1',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderAdminConsole() {
  return render(
    <MemoryRouter initialEntries={['/admin/events']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<AdminRoute />}>
              <Route path="/admin/events" element={<AdminEventsPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('AdminEventsPage (RBAC & CRUD / Seat Management / Soft Delete)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('denies non-admin USER access to AdminEventsPage', async () => {
    setStoredAccessToken('user-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'u-1', name: 'Regular User', email: 'user@example.com', role: 'USER' },
    });

    renderAdminConsole();

    await waitFor(() => {
      expect(screen.getByText(/administrator privileges required/i)).toBeInTheDocument();
    });
    expect(eventsApi.listEventsApi).not.toHaveBeenCalled();
  });

  it('allows ADMIN to view events and create a new event', async () => {
    const user = userEvent.setup();
    setStoredAccessToken('admin-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'a-1', name: 'System Admin', email: 'admin@example.com', role: 'ADMIN' },
    });

    const createdEvent = buildAdminEvent({
      id: 'evt-new',
      eventCode: 'NEW2027',
      name: 'Cloud Summit',
      totalSeats: 120,
      availableSeats: 120,
    });

    vi.mocked(eventsApi.listEventsApi)
      .mockResolvedValueOnce({ events: [buildAdminEvent()] })
      .mockResolvedValueOnce({ events: [buildAdminEvent(), createdEvent] });

    vi.mocked(eventsApi.createEventApi).mockResolvedValue({
      message: 'Event created successfully',
      event: createdEvent,
    });

    renderAdminConsole();

    await waitFor(() => {
      expect(screen.getByText('DevOps Days 2027')).toBeInTheDocument();
    });
    expect(screen.getByText('70 / 100')).toBeInTheDocument();
    expect(screen.getByText('₹1,500.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ create event/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'NEW2027');
    await user.type(screen.getByLabelText(/event name/i), 'Cloud Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Noida Expo');
    await user.type(screen.getByLabelText(/category/i), 'Conference');
    fireEvent.change(screen.getByLabelText(/start date & time/i), {
      target: { value: '2027-09-12T11:00' },
    });
    await user.type(screen.getByLabelText(/ticket price \(inr\)/i), '1999');
    await user.type(screen.getByLabelText(/total seats/i), '120');

    await user.click(screen.getByRole('button', { name: /^create event$/i }));

    await waitFor(() => {
      expect(eventsApi.createEventApi).toHaveBeenCalledWith({
        eventCode: 'NEW2027',
        name: 'Cloud Summit',
        venue: 'Noida Expo',
        category: 'Conference',
        startsAt: new Date('2027-09-12T11:00').toISOString(),
        ticketPriceCents: 199900,
        totalSeats: 120,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Cloud Summit')).toBeInTheDocument();
    });
  });

  it('allows ADMIN to edit an event without modifying seats and surfaces duplicate code API conflicts', async () => {
    const user = userEvent.setup();
    setStoredAccessToken('admin-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'a-1', name: 'System Admin', email: 'admin@example.com', role: 'ADMIN' },
    });

    const initial = buildAdminEvent();
    const updated = buildAdminEvent({
      name: 'DevOps Days Updated',
      ticketPriceCents: 200000,
    });

    vi.mocked(eventsApi.listEventsApi)
      .mockResolvedValueOnce({ events: [initial] })
      .mockResolvedValueOnce({ events: [updated] });

    vi.mocked(eventsApi.updateEventApi)
      .mockRejectedValueOnce(
        new ApiClientError(409, 'CONFLICT', 'An event with this event code already exists'),
      )
      .mockResolvedValueOnce({
        message: 'Event updated successfully',
        event: updated,
      });

    renderAdminConsole();

    await waitFor(() => {
      expect(screen.getByText('DevOps Days 2027')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /edit/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'DevOps Days Updated');

    await user.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An event with this event code already exists',
      );
    });

    await user.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(screen.getByText('DevOps Days Updated')).toBeInTheDocument();
    });
  });

  it('validates add-seats positive integer and updates seat totals via POST /api/events/:id/add-seats', async () => {
    const user = userEvent.setup();
    setStoredAccessToken('admin-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'a-1', name: 'System Admin', email: 'admin@example.com', role: 'ADMIN' },
    });

    const initial = buildAdminEvent({ totalSeats: 100, availableSeats: 70 });
    const afterSeats = buildAdminEvent({ totalSeats: 150, availableSeats: 120 });

    vi.mocked(eventsApi.listEventsApi).mockResolvedValue({ events: [initial] });
    vi.mocked(eventsApi.addSeatsApi).mockResolvedValue({
      message: 'Seats added successfully',
      event: afterSeats,
    });

    renderAdminConsole();

    await waitFor(() => {
      expect(screen.getByText('70 / 100')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsInput = screen.getByLabelText(/seats to add/i);

    await user.clear(seatsInput);
    await user.type(seatsInput, '0');
    fireEvent.submit(seatsInput.closest('form')!);
    expect(screen.getByText(/must be a positive whole number/i)).toBeInTheDocument();
    expect(eventsApi.addSeatsApi).not.toHaveBeenCalled();

    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(eventsApi.addSeatsApi).toHaveBeenCalledWith(initial.id, { seats: 50 });
    });
    await waitFor(() => {
      expect(screen.getByText('120 / 150')).toBeInTheDocument();
    });
  });

  it('prompts confirmation before soft-deleting an event and removes it from the list', async () => {
    const user = userEvent.setup();
    setStoredAccessToken('admin-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'a-1', name: 'System Admin', email: 'admin@example.com', role: 'ADMIN' },
    });

    const initial = buildAdminEvent();
    vi.mocked(eventsApi.listEventsApi).mockResolvedValue({ events: [initial] });
    vi.mocked(eventsApi.deleteEventApi).mockResolvedValue({
      message: 'Event deleted successfully',
    });

    renderAdminConsole();

    await waitFor(() => {
      expect(screen.getByText('DevOps Days 2027')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(eventsApi.deleteEventApi).toHaveBeenCalledWith(initial.id);
    });
    await waitFor(() => {
      expect(screen.queryByText('DevOps Days 2027')).not.toBeInTheDocument();
    });
  });
});
