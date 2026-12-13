import { useState, type FormEvent } from 'react';
import type {
  CreateEventPayload,
  EventItem,
  UpdateEventPayload,
} from '../../types/event';
import {
  centsToRupeesInput,
  fromDateTimeLocalValue,
  rupeesToCents,
  toDateTimeLocalValue,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { ErrorMessage } from '../ui/ErrorMessage';
import { Input } from '../ui/Input';

export interface EventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: EventItem;
  submitting: boolean;
  apiError: string | null;
  onCancel: () => void;
  onSubmit: (payload: CreateEventPayload | UpdateEventPayload) => void | Promise<void>;
}

interface EventFormErrors {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: string;
  price?: string;
  totalSeats?: string;
}

export function EventForm({
  mode,
  initialEvent,
  submitting,
  apiError,
  onCancel,
  onSubmit,
}: EventFormProps) {
  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? '');
  const [startsAtLocal, setStartsAtLocal] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.startsAt) : '',
  );
  const [priceRupees, setPriceRupees] = useState(
    initialEvent ? centsToRupeesInput(initialEvent.ticketPriceCents) : '',
  );
  const [totalSeatsRaw, setTotalSeatsRaw] = useState('');
  const [fieldErrors, setFieldErrors] = useState<EventFormErrors>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors: EventFormErrors = {};
    const normalizedCode = eventCode.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();
    const trimmedCategory = category.trim();
    const startsAtIso = fromDateTimeLocalValue(startsAtLocal);
    const ticketPriceCents = rupeesToCents(priceRupees);

    if (!normalizedCode) {
      errors.eventCode = 'Event code is required';
    } else if (normalizedCode.length > 64) {
      errors.eventCode = 'Event code must be at most 64 characters';
    }

    if (!trimmedName) {
      errors.name = 'Event name is required';
    } else if (trimmedName.length > 160) {
      errors.name = 'Event name must be at most 160 characters';
    }

    if (!trimmedVenue) {
      errors.venue = 'Venue is required';
    } else if (trimmedVenue.length > 160) {
      errors.venue = 'Venue must be at most 160 characters';
    }

    if (!trimmedCategory) {
      errors.category = 'Category is required';
    } else if (trimmedCategory.length > 80) {
      errors.category = 'Category must be at most 80 characters';
    }

    if (!startsAtIso) {
      errors.startsAt = 'Valid start date and time is required';
    }

    if (ticketPriceCents === null) {
      errors.price = 'Ticket price must be a non-negative INR amount (up to 2 decimals)';
    }

    let parsedSeats = 0;
    if (mode === 'create') {
      if (!/^\d+$/.test(totalSeatsRaw.trim())) {
        errors.totalSeats = 'Total seats must be a positive whole number';
      } else {
        parsedSeats = Number.parseInt(totalSeatsRaw.trim(), 10);
        if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
          errors.totalSeats = 'Total seats must be at least 1';
        }
      }
    }

    setFieldErrors(errors);
    if (
      Object.keys(errors).length > 0 ||
      !startsAtIso ||
      ticketPriceCents === null
    ) {
      return;
    }

    const basePayload: UpdateEventPayload = {
      eventCode: normalizedCode,
      name: trimmedName,
      venue: trimmedVenue,
      category: trimmedCategory,
      startsAt: startsAtIso,
      ticketPriceCents,
    };

    if (mode === 'create') {
      const createPayload: CreateEventPayload = {
        ...basePayload,
        totalSeats: parsedSeats,
      };
      void onSubmit(createPayload);
      return;
    }

    void onSubmit(basePayload);
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {apiError && <ErrorMessage message={apiError} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Event code"
          type="text"
          placeholder="e.g. TECH2027"
          value={eventCode}
          error={fieldErrors.eventCode}
          onChange={(e) => setEventCode(e.target.value)}
        />
        <Input
          label="Category"
          type="text"
          placeholder="e.g. Conference"
          value={category}
          error={fieldErrors.category}
          onChange={(e) => setCategory(e.target.value)}
        />
      </div>

      <Input
        label="Event name"
        type="text"
        placeholder="e.g. AI Engineering Summit"
        value={name}
        error={fieldErrors.name}
        onChange={(e) => setName(e.target.value)}
      />

      <Input
        label="Venue"
        type="text"
        placeholder="e.g. Pragati Maidan, New Delhi"
        value={venue}
        error={fieldErrors.venue}
        onChange={(e) => setVenue(e.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Start date & time"
          type="datetime-local"
          value={startsAtLocal}
          error={fieldErrors.startsAt}
          onChange={(e) => setStartsAtLocal(e.target.value)}
        />
        <Input
          label="Ticket price (INR)"
          type="text"
          inputMode="decimal"
          placeholder="1500.00"
          value={priceRupees}
          error={fieldErrors.price}
          onChange={(e) => setPriceRupees(e.target.value)}
        />
      </div>

      {mode === 'create' && (
        <Input
          label="Total seats"
          type="number"
          min={1}
          step={1}
          placeholder="100"
          value={totalSeatsRaw}
          error={fieldErrors.totalSeats}
          onChange={(e) => setTotalSeatsRaw(e.target.value)}
        />
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-dashed border-stroke-dashed pt-4 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={submitting}
          className="w-full sm:w-auto"
        >
          Cancel
        </Button>
        <Button type="submit" isLoading={submitting} className="w-full sm:w-auto">
          {mode === 'create'
            ? submitting
              ? 'Creating...'
              : 'Create Event'
            : submitting
              ? 'Saving...'
              : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}
