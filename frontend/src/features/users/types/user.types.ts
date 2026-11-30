import type { UserRole } from '@/types/common';

/**
 * Detailed user profile representation returned by the private profile endpoint.
 */
export interface UserProfile {
  id: string;
  email: string | null;
  name: string;
  username: string | null;
  role: UserRole;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Request payload for updating the authenticated user's profile details.
 */
export interface UpdateProfileRequest {
  name?: string;
  username?: string | null;
}

/**
 * Public profile projection of a user safe for unauthenticated exploration.
 * Excludes sensitive fields such as email and internal metadata.
 */
export interface PublicUserProfile {
  id: string;
  name: string;
  username: string | null;
  role: UserRole;
  createdAt: string;
}

/**
 * Administrative user row returned by the paginated user directory.
 * Contact details are deliberately absent from this projection.
 */
export interface AdminUserListItem {
  id: string;
  name: string;
  username: string | null;
  role: UserRole;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Request payload accepted by the administrative role change endpoint.
 */
export interface UpdateRoleRequest {
  role: UserRole;
}

/**
 * Projection returned after a successful administrative role change.
 */
export interface UserRoleChangeResult {
  id: string;
  name: string;
  username: string | null;
  role: UserRole;
  updatedAt: string;
}

