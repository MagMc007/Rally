'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useSession } from '../hooks/useSession';
import { useAppDispatch } from '@/store/hooks';
import { setRedirectAfterLogin } from '@/store/slices/authSlice';
import { ROUTES } from '@/lib/constants/routes';
import { LoadingState } from '@/components/shared/LoadingState';
import { ForbiddenState } from '@/components/shared/ForbiddenState';
import type { UserRole } from '@/types/common';

export interface RequireRoleProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

function RequireRoleContent({
  allowedRoles,
  children,
  fallback,
}: RequireRoleProps): React.ReactElement | null {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const { user, role, isAuthenticated, isLoading, isFetching } = useSession();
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
    return <>{fallback ?? <LoadingState message="Authorizing..." variant="fullscreen" />}</>;
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const hasPermission = Boolean(role && allowedRoles.includes(role));

  if (!hasPermission) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return <ForbiddenState />;
  }

  return <>{children}</>;
}

/**
 * Role-based authorization guard checking permissions against user role.
 * Displays loading indicators during resolution, redirects unauthenticated visitors to login,
 * and renders an accessible 403 presentation if role privileges are insufficient.
 * Suspense-bounded to ensure safe Next.js static prerendering when reading search parameters.
 *
 * @param {RequireRoleProps} props Component properties
 * @returns {React.ReactElement | null} Authorized children, loading placeholder, or 403 fallback
 */
export function RequireRole(props: RequireRoleProps): React.ReactElement | null {
  return (
    <React.Suspense
      fallback={props.fallback ?? <LoadingState message="Authorizing..." variant="fullscreen" />}
    >
      <RequireRoleContent {...props} />
    </React.Suspense>
  );
}

