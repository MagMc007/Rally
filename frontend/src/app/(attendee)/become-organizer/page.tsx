import React from 'react';
import type { Metadata } from 'next';
import { BecomeOrganizerContent } from '@/features/organizer';

export const metadata: Metadata = {
  title: 'Organizer Verification | Rally',
  description: 'Apply for event organizer status on Rally to publish events and receive direct Chapa payouts.',
};

/**
 * Attendee organizer verification onboarding page.
 * Manages organizer application submission, review tracking, and reapplication flows.
 *
 * @returns {React.ReactElement} Organizer verification view
 */
export default function BecomeOrganizerPage(): React.ReactElement {
  return <BecomeOrganizerContent />;
}

