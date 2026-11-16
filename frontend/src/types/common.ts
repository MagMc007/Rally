/**
 * Shared domain entity contracts and status union types.
 * Synchronized with the backend Swagger schema and database models.
 */

export type UserRole = 'USER' | 'ORGANIZER' | 'ADMIN';

export interface User {
  id: string;
  email: string | null;
  name: string;
  username: string | null;
  role: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED' | 'COMPLETED';

export type ModerationStatus = 'APPROVED' | 'FLAGGED' | 'REMOVED';

export type EventCategory =
  | 'CONFERENCE'
  | 'WORKSHOP'
  | 'CONCERT'
  | 'MUSIC'
  | 'TECHNOLOGY'
  | 'BUSINESS'
  | 'ARTS'
  | 'EXHIBITION'
  | 'SPORTS'
  | 'NETWORKING'
  | 'COMMUNITY'
  | 'EDUCATION'
  | 'ENTERTAINMENT'
  | 'OTHER';

export interface Event {
  id: string;
  organizerId: string;
  title: string;
  description: string | null;
  bannerUrl: string | null;
  category: EventCategory;
  venue: string;
  city: string;
  location: string;
  latitude: string | null;
  longitude: string | null;
  startAt: string;
  endAt: string;
  status: EventStatus;
  moderationStatus: ModerationStatus;
  moderationReason?: string | null;
  createdAt: string;
  updatedAt?: string;
  organizer?: {
    id: string;
    name: string;
    username?: string | null;
  };
  ticketTypes?: TicketType[];
  minPrice?: string | number | null;
  totalCapacity?: number;
  totalSold?: number;
  hasSales?: boolean;
}

export interface TicketType {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  price: string | number;
  quantity: number;
  sold?: number;
  available?: number;
  purchaseLimit?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED' | 'EXPIRED';

export interface Order {
  id: string;
  userId: string;
  ticketTypeId: string;
  quantity: number;
  totalPrice: string | number;
  status: OrderStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt?: string;
  ticketType?: TicketType;
  event?: Event;
}

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export interface Payment {
  id: string;
  orderId: string;
  amount: string | number;
  currency: string;
  status: PaymentStatus;
  transactionRef?: string | null;
  checkoutUrl?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type TicketStatus = 'AVAILABLE' | 'HELD' | 'PAID' | 'CANCELLED' | 'USED';

export interface Ticket {
  id: string;
  ticketCode: string;
  orderId: string;
  eventId: string;
  ticketTypeId: string;
  userId: string;
  status: TicketStatus;
  qrCode?: string;
  checkedInAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  event?: Event;
  ticketType?: TicketType;
}

export type OrganizerVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface OrganizerApplication {
  id: string;
  userId: string;
  status: OrganizerVerificationStatus;
  organizationName: string;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt?: string;
  user?: User;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  user?: User | null;
}

