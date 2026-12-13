import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getReadableApiError } from '../api/client';
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  listEventsApi,
  updateEventApi,
} from '../api/events.api';
import { EventForm } from '../components/events/EventForm';
import { AppLayout } from '../components/layout/AppLayout';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { Input } from '../components/ui/Input';
import { Loader } from '../components/ui/Loader';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import type {
  CreateEventPayload,
  EventItem,
  UpdateEventPayload,
} from '../types/event';
import { formatCurrencyCents, formatEventDateTime } from '../utils/format';
import { getCategoryBadgeClass } from '../utils/theme';

export function AdminEventsPage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formModalMode, setFormModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | undefined>(undefined);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formApiError, setFormApiError] = useState<string | null>(null);

  const [addSeatsTarget, setAddSeatsTarget] = useState<EventItem | null>(null);
  const [seatsInput, setSeatsInput] = useState('');
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const [addingSeats, setAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await listEventsApi();
      setEvents(response.events);
    } catch (err) {
      setLoadError(
        getReadableApiError(err, 'Unable to load upcoming events right now.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(undefined);
    setFormApiError(null);
    setFormModalMode('create');
  };

  const openEditModal = (eventItem: EventItem) => {
    setEditingEvent(eventItem);
    setFormApiError(null);
    setFormModalMode('edit');
  };

  const closeFormModal = () => {
    if (formSubmitting) {
      return;
    }
    setFormModalMode(null);
    setEditingEvent(undefined);
    setFormApiError(null);
  };

  const handleFormSubmit = async (
    payload: CreateEventPayload | UpdateEventPayload,
  ) => {
    setFormSubmitting(true);
    setFormApiError(null);
    try {
      if (formModalMode === 'create') {
        const res = await createEventApi(payload as CreateEventPayload);
        showToast({
          type: 'success',
          title: 'Event created',
          message: `${res.event.name} (${res.event.eventCode}) is now live.`,
        });
      } else if (formModalMode === 'edit' && editingEvent) {
        const res = await updateEventApi(
          editingEvent.id,
          payload as UpdateEventPayload,
        );
        showToast({
          type: 'success',
          title: 'Event updated',
          message: `${res.event.name} details saved.`,
        });
      }
      setFormModalMode(null);
      setEditingEvent(undefined);
      await loadEvents();
    } catch (err) {
      setFormApiError(
        getReadableApiError(err, 'Unable to save event changes right now.'),
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const openAddSeatsModal = (eventItem: EventItem) => {
    setAddSeatsTarget(eventItem);
    setSeatsInput('');
    setSeatsError(null);
  };

  const closeAddSeatsModal = () => {
    if (addingSeats) {
      return;
    }
    setAddSeatsTarget(null);
    setSeatsInput('');
    setSeatsError(null);
  };

  const handleAddSeatsSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!addSeatsTarget || addingSeats) {
      return;
    }

    setSeatsError(null);
    if (!/^\d+$/.test(seatsInput.trim())) {
      setSeatsError('Seats to add must be a positive whole number');
      return;
    }

    const seats = Number.parseInt(seatsInput.trim(), 10);
    if (!Number.isInteger(seats) || seats < 1) {
      setSeatsError('Seats to add must be a positive whole number');
      return;
    }

    setAddingSeats(true);
    try {
      const response = await addSeatsApi(addSeatsTarget.id, { seats });
      setEvents((prev) =>
        prev.map((item) => (item.id === response.event.id ? response.event : item)),
      );
      showToast({
        type: 'success',
        title: 'Capacity increased',
        message: `Added ${seats} seat(s) to ${response.event.name}.`,
      });
      setAddSeatsTarget(null);
      setSeatsInput('');
    } catch (err) {
      setSeatsError(
        getReadableApiError(err, 'Unable to add seats right now. Please try again.'),
      );
    } finally {
      setAddingSeats(false);
    }
  };

  const openDeleteModal = (eventItem: EventItem) => {
    setDeleteTarget(eventItem);
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    if (deleting) {
      return;
    }
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteEventApi(deleteTarget.id);
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast({
        type: 'info',
        title: 'Event deleted',
        message: `${deleteTarget.name} was soft-deleted; historical bookings remain preserved.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        getReadableApiError(err, 'Unable to delete event right now.'),
      );
    } finally {
      setDeleting(false);
    }
  };

  const totalCapacity = events.reduce((sum, evt) => sum + evt.totalSeats, 0);
  const totalAvailable = events.reduce((sum, evt) => sum + evt.availableSeats, 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Admin Event Management
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Create upcoming events, update details, expand seat inventory, or archive listings.
            </p>
          </div>
          <Button onClick={openCreateModal} className="self-start sm:self-auto">
            + Create Event
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="surface-card rounded-xl p-4 shadow-brutal-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Active Events
            </p>
            <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-ink-primary">
              {events.length}
            </p>
          </div>
          <div className="surface-panel rounded-xl p-4 shadow-brutal-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Total Capacity
            </p>
            <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-ink-primary">
              {totalCapacity}
            </p>
          </div>
          <div className="surface-highlight rounded-xl p-4 shadow-brutal-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-primary">
              Available Seats
            </p>
            <p className="mt-1.5 font-heading text-2xl font-extrabold tabular-nums text-ink-primary">
              {totalAvailable}
            </p>
          </div>
        </div>

        {loading ? (
          <Loader label="Loading event inventory..." />
        ) : loadError ? (
          <ErrorMessage
            message={loadError}
            onRetry={() => {
              void loadEvents();
            }}
          />
        ) : events.length === 0 ? (
          <EmptyState
            title="No active upcoming events"
            description="Create your first upcoming event to start accepting ticket bookings."
            action={<Button onClick={openCreateModal}>+ Create Event</Button>}
          />
        ) : (
          <div className="surface-card overflow-hidden rounded-2xl shadow-brutal-xs">
            <div className="hidden grid-cols-12 gap-3 border-b border-stroke bg-surface-secondary px-5 py-3 text-xs font-bold uppercase tracking-wider text-ink-secondary md:grid">
              <div className="col-span-3">Event</div>
              <div className="col-span-3">Venue &amp; Schedule</div>
              <div className="col-span-2">Price</div>
              <div className="col-span-1">Seats</div>
              <div className="col-span-3 text-right">Actions</div>
            </div>

            <div className="divide-y divide-stroke-subtle">
              {events.map((eventItem) => (
                <div
                  key={eventItem.id}
                  className="grid grid-cols-1 gap-3 p-4 transition-colors hover:bg-surface-secondary/55 md:grid-cols-12 md:items-center md:px-5"
                >
                  <div className="min-w-0 md:col-span-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-stroke-subtle bg-surface-secondary px-2 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
                        {eventItem.eventCode}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-bold ${getCategoryBadgeClass(eventItem.category)}`}
                      >
                        {eventItem.category}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-heading font-bold text-ink-primary">
                      {eventItem.name}
                    </h2>
                  </div>

                  <div className="text-sm text-ink-secondary md:col-span-3">
                    <p className="font-semibold text-ink-primary">{eventItem.venue}</p>
                    <p className="text-xs tabular-nums text-ink-secondary">
                      {formatEventDateTime(eventItem.startsAt)}
                    </p>
                  </div>

                  <div className="font-heading text-sm font-extrabold tabular-nums text-ink-primary md:col-span-2">
                    {formatCurrencyCents(eventItem.ticketPriceCents)}
                  </div>

                  <div className="text-sm font-bold tabular-nums text-status-success md:col-span-1">
                    {eventItem.availableSeats} / {eventItem.totalSeats}
                  </div>

                  <div className="flex flex-wrap gap-2 md:col-span-3 md:justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditModal(eventItem)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="accent"
                      size="sm"
                      onClick={() => openAddSeatsModal(eventItem)}
                    >
                      Add Seats
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => openDeleteModal(eventItem)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={formModalMode !== null}
        onClose={closeFormModal}
        title={formModalMode === 'edit' ? 'Edit Event' : 'Create New Event'}
      >
        {formModalMode && (
          <EventForm
            key={editingEvent?.id ?? 'create'}
            mode={formModalMode}
            initialEvent={editingEvent}
            submitting={formSubmitting}
            apiError={formApiError}
            onCancel={closeFormModal}
            onSubmit={handleFormSubmit}
          />
        )}
      </Modal>

      <Modal
        isOpen={Boolean(addSeatsTarget)}
        onClose={closeAddSeatsModal}
        title="Add Event Seats"
      >
        {addSeatsTarget && (
          <form noValidate onSubmit={handleAddSeatsSubmit} className="space-y-4">
            <div className="surface-panel rounded-xl p-3.5 text-sm">
              <p className="font-heading font-bold text-ink-primary">{addSeatsTarget.name}</p>
              <p className="mt-1 text-xs tabular-nums text-ink-secondary">
                Current inventory:{' '}
                <span className="font-bold text-status-success">
                  {addSeatsTarget.availableSeats} available
                </span>{' '}
                / {addSeatsTarget.totalSeats} total seats
              </p>
            </div>

            {seatsError && <ErrorMessage message={seatsError} />}

            <Input
              label="Seats to add"
              type="number"
              min={1}
              step={1}
              placeholder="50"
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
            />

            <div className="flex flex-col-reverse gap-2 border-t border-dashed border-stroke-dashed pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={closeAddSeatsModal}
                disabled={addingSeats}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" isLoading={addingSeats} className="w-full sm:w-auto">
                {addingSeats ? 'Updating...' : 'Confirm Add Seats'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={closeDeleteModal}
        title="Confirm Event Deletion"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">
              Are you sure you want to delete{' '}
              <strong className="text-ink-primary">{deleteTarget.name}</strong> (
              <span className="rounded border border-stroke-subtle bg-surface-secondary px-1.5 py-0.5 font-mono text-xs font-semibold text-ink-primary">
                {deleteTarget.eventCode}
              </span>
              )? It will be removed from upcoming listings while existing booking records remain
              preserved.
            </p>

            {deleteError && <ErrorMessage message={deleteError} />}

            <div className="flex flex-col-reverse gap-2 border-t border-dashed border-stroke-dashed pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                isLoading={deleting}
                onClick={() => {
                  void handleConfirmDelete();
                }}
                className="w-full sm:w-auto"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
