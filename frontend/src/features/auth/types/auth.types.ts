import type { User, UserRole } from '@/types/common';

/**
 * Credentials supplied by the user to authenticate against the session endpoint.
 */
export interface LoginCredentials {
  email: string;
  password: string;
}

/**
 * Payload submitted during account creation.
 */
export interface SignupInput {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  phone?: string | null;
}

/**
 * Normalized API payload transmitted to the backend registration endpoint.
 */
export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  phone?: string | null;
}

/**
 * Authenticated user profile entity with optional contact details.
 */
export interface AuthUser extends User {
  phone?: string | null;
}

/**
 * Envelope response payload returned by authentication endpoints.
 */
export interface AuthResponse {
  user: AuthUser;
}

/**
 * Client session state representing current authentication status.
 */
export interface SessionState {
  user: AuthUser | null;
  role: UserRole | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

