'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useSession } from '../hooks/useSession';
import { useAppDispatch } from '@/store/hooks';
import { setRedirectAfterLogin } from '@/store/slices/authSlice';
import { ROUTES } from '@/lib/constants/routes';
import { LoadingState } from '@/components/shared/LoadingState';

export interface RequireAuthProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

function RequireAuthContent({ children, fallback }: RequireAuthProps): React.ReactElement | null {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const { isAuthenticated, isLoading, isFetching } = useSession();
  const isPendingSession = isLoading || (isFetching && !isAuthenticated);

  useEffect(() => {
    if (!isPendingSession && !isAuthenticated) {
      const currentQuery = searchParams.toString();
      const currentPath = currentQuery ? `${pathname}?${currentQuery}` : pathname;

      dispatch(setRedirectAfterLogin(currentPath));
      const targetUrl = `${ROUTES.LOGIN}?next=${encodeURIComponent(currentPath)}`;
      router.replace(targetUrl);
    }
  }, [isPendingSession, isAuthenticated, pathname, searchParams, dispatch, router]);

  if (isPendingSession) {
    return <>{fallback ?? <LoadingState message="Checking session..." variant="fullscreen" />}</>;
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}

/**
 * Route protection wrapper requiring an authenticated caller session.
 * Displays a loading placeholder while evaluating credentials and routes
 * unauthenticated visitors to login with return path persistence.
 * Suspense-bounded to ensure safe Next.js static prerendering when reading search parameters.
 *
 * @param {RequireAuthProps} props Component properties
 * @returns {React.ReactElement | null} Authenticated children or fallback placeholder
 */
export function RequireAuth(props: RequireAuthProps): React.ReactElement | null {
  return (
    <React.Suspense
      fallback={props.fallback ?? <LoadingState message="Checking session..." variant="fullscreen" />}
    >
      <RequireAuthContent {...props} />
    </React.Suspense>
  );
}

