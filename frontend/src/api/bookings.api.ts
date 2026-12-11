import { apiRequest } from './client';
import type {
  BookingResponse,
  CreateBookingPayload,
  MyBookingsResponse,
} from '../types/booking';

export async function bookTicketsApi(
  eventId: string,
  payload: CreateBookingPayload,
): Promise<BookingResponse> {
  return apiRequest<BookingResponse>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMyBookingsApi(): Promise<MyBookingsResponse> {
  return apiRequest<MyBookingsResponse>('/bookings/me', {
    method: 'GET',
  });
}

export async function cancelBookingApi(bookingId: string): Promise<BookingResponse> {
  return apiRequest<BookingResponse>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
}
