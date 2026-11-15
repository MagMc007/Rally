import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata = {
  title: 'My Orders | Rally',
};

/**
 * Attendee order history placeholder page.
 *
 * @returns {React.ReactElement} Orders view
 */
export default function OrdersPage(): React.ReactElement {
  return (
    <div>
      <PageHeader
        title="Order History"
        kicker="Transactions"
        description="Review previous orders, payment statuses, and transaction receipts."
        variant="attendee"
      />
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[var(--muted)] font-mono text-sm">
        Order history and checkout receipts will appear here.
      </div>
    </div>
  );
}

