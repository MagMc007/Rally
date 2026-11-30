'use client';

import React from 'react';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingState,
} from '@/components/shared';
import { resolveAdminViewState } from '../utils/adminErrorState';

/**
 * Props accepted by the shared administrative data-state boundary.
 */
export interface AdminStateBoundaryProps {
  isLoading?: boolean;
  hasData?: boolean;
  error?: unknown;
  onRetry?: () => void;
  isRetrying?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  children: React.ReactNode;
}

/**
 * Renders one consistent loading, empty, error, forbidden or session-expired
 * state for every administrative data view. Successful queries render children.
 *
 * @param {AdminStateBoundaryProps} props View state inputs and successful content
 * @returns {React.ReactElement} Resolved presentation state
 */
export function AdminStateBoundary({
  isLoading = false,
  hasData = false,
  error,
  onRetry,
  isRetrying = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no records matching the current filters.',
  emptyActionLabel,
  onEmptyAction,
  children,
}: AdminStateBoundaryProps): React.ReactElement {
  const state = resolveAdminViewState({ isLoading, hasData, error });

  if (state === 'loading') {
    return <LoadingState variant="card" message="Loading records..." role="status" />;
  }

  if (state === 'session-expired') {
    return (
      <LoadingState
        variant="card"
        message="Your session has ended. Redirecting to sign in..."
        role="status"
      />
    );
  }

  if (state === 'forbidden') {
    return <ForbiddenState variant="inline" />;
  }

  if (state === 'rate-limited') {
    return (
      <ErrorState
        title="Too many requests"
        error={error}
        onRetry={onRetry}
        isRetrying={isRetrying}
      />
    );
  }

  if (state === 'error') {
    return (
      <ErrorState
        title="Unable to load records"
        error={error}
        onRetry={onRetry}
        isRetrying={isRetrying}
      />
    );
  }

  if (state === 'empty') {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return <>{children}</>;
}
