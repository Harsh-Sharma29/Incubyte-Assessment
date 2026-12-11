export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceCents: number;
  totalSeats: number;
  availableSeats: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceCents: number;
  totalSeats: number;
}

export interface UpdateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceCents: number;
}

export interface AddSeatsPayload {
  seats: number;
}

export interface EventsListResponse {
  events: EventItem[];
}

export interface EventMutationResponse {
  message: string;
  event: EventItem;
}
