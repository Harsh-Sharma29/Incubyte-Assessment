export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingSummary {
  id: string;
  eventId: string;
  tickets: number;
  ticketPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
}

export interface BookedEventInfo {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
}

export interface MyBookingItem {
  id: string;
  eventId: string;
  tickets: number;
  ticketPriceCents: number;
  totalPriceCents: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: BookedEventInfo;
}

export interface CreateBookingPayload {
  tickets: number;
}

export interface BookingResponse {
  message: string;
  booking: BookingSummary;
}

export interface MyBookingsResponse {
  bookings: MyBookingItem[];
}
