import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { SignupForm } from '@/features/auth';
import { LoadingState } from '@/components/shared/LoadingState';

export const metadata: Metadata = {
  title: 'Create Account | Rally',
  description: 'Join the Rally platform to discover events and manage tickets',
};

/**
 * Route page hosting the attendee account registration form.
 * Wrapped in Suspense boundary for client search parameter hydration.
 *
 * @returns {React.ReactElement} Signup page
 */
export default function SignupPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading..." variant="card" />}>
      <SignupForm />
    </Suspense>
  );
}

