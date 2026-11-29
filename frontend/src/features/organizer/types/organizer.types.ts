import type { PaginationMeta } from '@/types/api';
import type { UserRole } from '@/types/common';

/**
 * Status lifecycle transitions for an organizer verification application.
 */
export type OrganizerVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/**
 * Organizer verification application record.
 */
export interface OrganizerApplication {
  id: string;
  userId: string;
  applicantEmail: string;
  businessName: string;
  phone?: string | null;
  description?: string | null;
  documentUrl?: string | null;
  status: OrganizerVerificationStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    username?: string | null;
    role: UserRole;
    createdAt: string;
  };
  reviewer?: {
    id: string;
    name: string;
    username?: string | null;
  };
}

/**
 * Application payload submitted by an attendee seeking organizer capabilities.
 */
export interface ApplyOrganizerRequest {
  businessName: string;
  phone: string;
  description: string;
  documentUrl: string;
}

/**
 * Request payload accepted by the administrative application rejection endpoint.
 */
export interface RejectApplicationRequest {
  rejectionReason: string;
}

/**
 * Paginated application list after the API envelope has been unwrapped.
 */
export interface OrganizerApplicationListResponse {
  items: OrganizerApplication[];
  meta: PaginationMeta;
}

