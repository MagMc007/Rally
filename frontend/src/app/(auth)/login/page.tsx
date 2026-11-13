import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth';
import { LoadingState } from '@/components/shared/LoadingState';

export const metadata: Metadata = {
  title: 'Sign In | Rally',
  description: 'Sign in to access your tickets, dashboard, or platform administration',
};

/**
 * Route page hosting the user sign-in form.
 * Wrapped in Suspense boundary for client search parameter hydration.
 *
 * @returns {React.ReactElement} Login page
 */
export default function LoginPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading..." variant="card" />}>
      <LoginForm />
    </Suspense>
  );
}

