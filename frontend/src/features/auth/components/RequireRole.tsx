'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useSession } from '../hooks/useSession';
import { useAppDispatch } from '@/store/hooks';
import { setRedirectAfterLogin } from '@/store/slices/authSlice';
import { ROUTES } from '@/lib/constants/routes';
import { LoadingState } from '@/components/shared/LoadingState';
import { Button } from '@/components/ui/button';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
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
  const { user, role, isAuthenticated, isLoading } = useSession();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const currentQuery = searchParams.toString();
      const currentPath = currentQuery ? `${pathname}?${currentQuery}` : pathname;

      dispatch(setRedirectAfterLogin(currentPath));
      const targetUrl = `${ROUTES.LOGIN}?next=${encodeURIComponent(currentPath)}`;
      router.replace(targetUrl);
    }
  }, [isLoading, isAuthenticated, pathname, searchParams, dispatch, router]);

  if (isLoading) {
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

    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 shadow-2xl text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
            <ShieldAlert size={24} />
          </div>
          <span className="font-mono text-xs uppercase tracking-wider text-rose-400">
            403 Forbidden
          </span>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
            Access Restricted
          </h2>
          <p className="text-sm text-[var(--muted)] mt-2">
            Your account does not possess the required permissions to view this section.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button
              type="button"
              variant="default"
              onClick={() => router.push(ROUTES.HOME)}
              className="w-full font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to Home</span>
            </Button>
          </div>
        </div>
      </div>
    );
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

