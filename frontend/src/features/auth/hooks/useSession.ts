'use client';

import { useGetMeQuery } from '../api/authApi';
import type { AuthUser, SessionState } from '../types/auth.types';
import type { UserRole } from '@/types/common';
import type { ApiError } from '@/types/api';


export interface UseSessionReturn extends SessionState {
  isFetching: boolean;
  error: ApiError | null;
  refetch: () => void;
}

/**
 * Subscribes to the authenticated user's session state via the getMe endpoint.
 * Exposes profile attributes, user role, and reactive loading flags.
 *
 * @returns {UseSessionReturn} Current user profile, role, and authentication status
 */
export function useSession(): UseSessionReturn {
  const { data: user, error, isLoading, isFetching, refetch } = useGetMeQuery();

  const authUser = (user as AuthUser) ?? null;
  const role: UserRole | null = authUser?.role ?? null;
  const isAuthenticated = Boolean(authUser && !error);

  return {
    user: authUser,
    role,
    isLoading,
    isFetching,
    isAuthenticated,
    error: (error as ApiError) ?? null,
    refetch,
  };
}

