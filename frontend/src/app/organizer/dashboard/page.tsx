import React from 'react';
import { OrganizerDashboardView } from '@/features/organizer/components/OrganizerDashboardView';

export const metadata = {
  title: 'Organizer Dashboard | Rally',
};

/**
 * Organizer dashboard route. Composes the client-side reporting view.
 *
 * @returns {React.ReactElement} Dashboard page
 */
export default function OrganizerDashboardPage(): React.ReactElement {
  return <OrganizerDashboardView />;
}
