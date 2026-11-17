import React from 'react';
import type { Metadata } from 'next';
import { ProfileForm } from '@/features/users';

export const metadata: Metadata = {
  title: 'Profile Settings | Rally',
  description: 'Manage your personal contact details, username handle, and account credentials.',
};

/**
 * Attendee profile management page.
 * Renders user profile settings with inline handle validation and security controls.
 *
 * @returns {React.ReactElement} Profile settings view
 */
export default function ProfilePage(): React.ReactElement {
  return <ProfileForm />;
}

