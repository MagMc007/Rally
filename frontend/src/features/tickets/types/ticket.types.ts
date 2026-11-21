import type { ListResponse } from '@/types/api';
import type { EventStatus } from '@/types/common';

/**
 * Represents a ticket tier configured for an event, including pricing and capacity.
 */
export interface TicketTypeTier {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  price: string;
  quantity: number;
  soldQuantity: number;
  available: number;
  maxPurchasable: number;
  purchaseLimit: number | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Payload required to configure a new ticket tier for an event.
 */
export interface CreateTicketTypeRequest {
  eventId: string;
  name: string;
  description?: string | null;
  price: number | string;
  quantity: number;
  purchaseLimit?: number | null;
}

/**
 * Payload for updating an existing ticket tier's attributes.
 */
export interface UpdateTicketTypeRequest {
  id: string;
  name?: string;
  description?: string | null;
  price?: number | string;
  quantity?: number;
  purchaseLimit?: number | null;
}

/** Lifecycle values reported for an issued admission pass. */
export type TicketStatus = 'VALID' | 'USED' | 'CANCELLED';

/** Event projection embedded in an issued pass. */
export interface TicketEvent {
  id: string;
  title: string;
  venue: string | null;
  city: string | null;
  location: string;
  policies: string | null;
  startAt: string;
  endAt: string;
  bannerUrl: string | null;
  status: EventStatus;
}

/** Ticket tier projection attached to an issued pass. */
export interface TicketTypeSummary {
  id: string;
  name: string;
  price: string;
}

/** Attendee projection attached to an issued pass. */
export interface TicketAttendee {
  id: string;
  name: string;
  username: string | null;
}

/**
 * Issued admission pass returned by the user ticket endpoints.
 * Optional relations are omitted by the API when the underlying record is unavailable.
 */
export interface Ticket {
  id: string;
  orderId: string;
  eventId: string;
  ticketCode: string;
  status: TicketStatus;
  checkedInAt: string | null;
  createdAt: string;
  event?: TicketEvent;
  ticketType?: TicketTypeSummary;
  attendee?: TicketAttendee;
}

/** Filters accepted when listing the authenticated user's ticket passes. */
export interface ListTicketsQuery {
  status?: TicketStatus;
  eventId?: string;
  page?: number;
  limit?: number;
}

/** Paginated ticket history delivered by the API layer after envelope unwrapping. */
export type TicketListResponse = ListResponse<Ticket>;

/** Parameters accepted by the signed QR endpoint. */
export interface TicketQrRequest {
  ticketId: string;
  allowUsed?: boolean;
}

/**
 * JSON QR payload. The browser renders the backend data URL and never generates
 * or signs QR content itself.
 */
export interface TicketQrResponse {
  format: 'json';
  qrDataUrl: string;
  qrToken: string;
  ticketCode: string;
  status: TicketStatus;
  checkedInAt: string | null;
  ticket: Ticket;
}

