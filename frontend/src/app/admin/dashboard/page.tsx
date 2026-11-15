import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata = {
  title: 'Admin Overview | Rally',
};

/**
 * Super administrator dashboard overview placeholder page.
 *
 * @returns {React.ReactElement} Overview view
 */
export default function AdminDashboardPage(): React.ReactElement {
  return (
    <div>
      <PageHeader
        title="Platform Overview"
        kicker="Executive Console"
        description="Monitor system health, platform settlements, user registrations, and event moderation."
        variant="admin"
      />
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[var(--muted)] font-mono text-sm">
        Platform performance indicators and management queues will appear here.
      </div>
    </div>
  );
}

