import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata = {
  title: 'Organizer Dashboard | Rally',
};

/**
 * Organizer dashboard placeholder page.
 *
 * @returns {React.ReactElement} Dashboard view
 */
export default function OrganizerDashboardPage(): React.ReactElement {
  return (
    <div>
      <PageHeader
        title="Dashboard"
        kicker="Organizer Portal"
        description="Overview of ticket sales, revenue, and active events."
        variant="organizer"
      />
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[var(--muted)] font-mono text-sm">
        Organizer dashboard metrics and quick actions will appear here.
      </div>
    </div>
  );
}

