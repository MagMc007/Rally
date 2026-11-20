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

