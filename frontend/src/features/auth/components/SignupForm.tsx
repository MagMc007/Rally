'use client';

import React from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AuthSplitView } from './AuthSplitView';

/**
 * Authentication signup form view matching the reference split design.
 *
 * @returns {React.ReactElement} Signup split view
 */
export function SignupForm(): React.ReactElement {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;

  return <AuthSplitView key={key} initialMode="signup" />;
}
