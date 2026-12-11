import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../types/event';
import { toDateTimeLocalValue } from '../../utils/format';
import { EventForm } from './EventForm';

function buildExistingEvent(): EventItem {
  return {
    id: 'evt-edit-1',
    eventCode: 'CONF2027',
    name: 'Cloud Architecture Summit',
    venue: 'Bengaluru Palace',
    category: 'Conference',
    startsAt: '2027-06-15T10:30:00.000Z',
    ticketPriceCents: 249950,
    totalSeats: 100,
    availableSeats: 70,
    createdById: 'admin-1',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

describe('EventForm (create & edit validation and payload contracts)', () => {
  it('validates required fields, valid rupee price, and positive integer totalSeats in create mode', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <EventForm
        mode="create"
        submitting={false}
        apiError={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(screen.getByText(/event code is required/i)).toBeInTheDocument();
    expect(screen.getByText(/event name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/venue is required/i)).toBeInTheDocument();
    expect(screen.getByText(/category is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Fill invalid fractional totalSeats & negative price
    await user.type(screen.getByLabelText(/event code/i), 'test2027');
    await user.type(screen.getByLabelText(/event name/i), 'Demo Event');
    await user.type(screen.getByLabelText(/venue/i), 'Delhi');
    await user.type(screen.getByLabelText(/category/i), 'Tech');
    fireEvent.change(screen.getByLabelText(/start date & time/i), {
      target: { value: '2027-08-20T18:00' },
    });
    await user.type(screen.getByLabelText(/ticket price \(inr\)/i), '-50');
    await user.type(screen.getByLabelText(/total seats/i), '0');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('converts INR price to integer cents and omits backend-managed fields on create', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <EventForm
        mode="create"
        submitting={false}
        apiError={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText(/event code/i), '  pycon27 ');
    await user.type(screen.getByLabelText(/event name/i), 'PyCon India 2027');
    await user.type(screen.getByLabelText(/venue/i), 'Chennai Trade Centre');
    await user.type(screen.getByLabelText(/category/i), 'Conference');
    fireEvent.change(screen.getByLabelText(/start date & time/i), {
      target: { value: '2027-09-10T09:30' },
    });
    await user.type(screen.getByLabelText(/ticket price \(inr\)/i), '1750.25');
    await user.type(screen.getByLabelText(/total seats/i), '300');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toEqual({
      eventCode: 'PYCON27',
      name: 'PyCon India 2027',
      venue: 'Chennai Trade Centre',
      category: 'Conference',
      startsAt: new Date('2027-09-10T09:30').toISOString(),
      ticketPriceCents: 175025,
      totalSeats: 300,
    });
    expect(payload).not.toHaveProperty('createdById');
    expect(payload).not.toHaveProperty('availableSeats');
    expect(payload).not.toHaveProperty('deletedAt');
  });

  it('hides totalSeats in edit mode, pre-fills values, and submits only editable fields', async () => {
    const user = userEvent.setup();
    const existing = buildExistingEvent();
    const onSubmit = vi.fn();

    render(
      <EventForm
        mode="edit"
        initialEvent={existing}
        submitting={false}
        apiError={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.queryByLabelText(/total seats/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/event code/i)).toHaveValue('CONF2027');
    expect(screen.getByLabelText(/ticket price \(inr\)/i)).toHaveValue('2499.50');
    expect(screen.getByLabelText(/start date & time/i)).toHaveValue(
      toDateTimeLocalValue(existing.startsAt),
    );

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Cloud Architecture Summit V2');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toEqual({
      eventCode: 'CONF2027',
      name: 'Cloud Architecture Summit V2',
      venue: 'Bengaluru Palace',
      category: 'Conference',
      startsAt: existing.startsAt,
      ticketPriceCents: 249950,
    });
    expect(payload).not.toHaveProperty('totalSeats');
    expect(payload).not.toHaveProperty('availableSeats');
  });
});
