import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata = {
  title: 'My Tickets | Rally',
};

/**
 * Attendee tickets placeholder page.
 *
 * @returns {React.ReactElement} Tickets view
 */
export default function MyTicketsPage(): React.ReactElement {
  return (
    <div>
      <PageHeader
        title="My Tickets"
        kicker="Passes & Access"
        description="View your active admission passes, access QR codes, and entry details."
        variant="attendee"
      />
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[var(--muted)] font-mono text-sm">
        Purchased tickets and scannable passes will appear here.
      </div>
    </div>
  );
}

