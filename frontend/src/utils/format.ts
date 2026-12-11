const inrCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const eventDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/**
 * Format integer minor currency units (paise/cents) into INR currency string (e.g. 150000 -> "₹1,500.00").
 */
export function formatCurrencyCents(cents: number): string {
  return inrCurrencyFormatter.format(cents / 100);
}

/**
 * Compute exact total price in integer minor units without floating-point arithmetic.
 */
export function calculateTotalCents(ticketPriceCents: number, tickets: number): number {
  return ticketPriceCents * tickets;
}

/**
 * Convert a rupee string entered by a user (e.g. "1500" or "49.50") to integer cents without float drift.
 * Returns null if the input is invalid, negative, or uses more than 2 decimal places.
 */
export function rupeesToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }

  const whole = Number.parseInt(match[1], 10);
  const fractionPadded = (match[2] ?? '').padEnd(2, '0');
  const fraction = Number.parseInt(fractionPadded, 10);
  const total = whole * 100 + fraction;

  if (!Number.isSafeInteger(total) || total > 2_147_483_647) {
    return null;
  }

  return total;
}

/**
 * Convert integer cents to a clean decimal rupee string for form pre-filling.
 */
export function centsToRupeesInput(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rem = cents % 100;
  if (rem === 0) {
    return String(whole);
  }
  return `${whole}.${String(rem).padStart(2, '0')}`;
}

/**
 * Format an ISO-8601 UTC timestamp in the user's local timezone consistently.
 */
export function formatEventDateTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return eventDateTimeFormatter.format(parsed);
}

/**
 * Convert an ISO-8601 timestamp into the local "YYYY-MM-DDTHH:mm" format required by HTML datetime-local inputs.
 */
export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (value: number) => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Convert a local "YYYY-MM-DDTHH:mm" value into an ISO-8601 UTC timestamp with offset.
 */
export function fromDateTimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return null;
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

/**
 * Return whether an event start timestamp has already been reached or passed.
 */
export function isEventStarted(startsAtIso: string): boolean {
  const parsed = Date.parse(startsAtIso);
  if (Number.isNaN(parsed)) {
    return false;
  }
  return parsed <= Date.now();
}

/**
 * Calculate UTF-8 encoded byte length to align client validation with backend bcrypt byte limits.
 */
export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}
