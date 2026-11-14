import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Authentication | Rally',
  description: 'Sign in or create an account on Rally',
};

/**
 * Shared layout wrapper for authentication routes.
 * Centers auth cards and provides responsive padding.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Auth view layout
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return <>{children}</>;
}

