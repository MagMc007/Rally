'use client';

import { useSyncExternalStore } from 'react';
import { useGetMeQuery } from '../api/authApi';
import type { AuthUser, SessionState } from '../types/auth.types';
import type { UserRole } from '@/types/common';
import type { ApiError } from '@/types/api';

const emptySubscribe = () => () => {};

export interface UseSessionReturn extends SessionState {
  isFetching: boolean;
  error: ApiError | null;
  refetch: () => void;
}

/**
 * Subscribes to the authenticated user's session state via the getMe endpoint.
 * Exposes profile attributes, user role, and reactive loading flags.
 *
 * Safely guards query execution to the client to avoid Next.js static prerendering
 * evaluating internal dynamic RTK Query timestamps (Date.now()) on the server.
 *
 * @returns {UseSessionReturn} Current user profile, role, and authentication status
 */
export function useSession(): UseSessionReturn {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const { data: user, error, isLoading, isFetching, refetch } = useGetMeQuery(undefined, {
    skip: !isClient,
  });

  const authUser = error ? null : ((user as AuthUser) ?? null);
  const role: UserRole | null = authUser?.role ?? null;
  const isAuthenticated = Boolean(isClient && authUser && !error);

  return {
    user: authUser,
    role,
    isLoading: !isClient ? true : isLoading,
    isFetching: !isClient ? false : isFetching,
    isAuthenticated,
    error: (error as ApiError) ?? null,
    refetch,
  };
}

