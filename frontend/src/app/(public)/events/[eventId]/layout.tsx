'use client';

import React from 'react';
import { RequireAuth } from '@/features/auth';

/**
 * Route protection layout ensuring the event detail view is only accessible to authenticated users.
 * Unauthenticated users are redirected to the login page with return path persistence.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Authenticated event detail layout
 */
export default function EventDetailLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return <RequireAuth>{children}</RequireAuth>;
}

