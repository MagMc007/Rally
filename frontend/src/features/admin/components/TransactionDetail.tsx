import React from 'react';
import { Card } from '@/components/ui/card';
import { CopyButton, Money, StatusBadge } from '@/components/shared';
import { formatDate } from '@/lib/utils/date';
import type { AdminTransactionDetail } from '../types/admin.types';

/**
 * Props accepted by the transaction detail panel.
 */
export interface TransactionDetailProps {
  transaction: AdminTransactionDetail;
}

/**
 * Shows a payment together with its order, buyer, event and issued tickets.
 * Refund data is intentionally never rendered.
 *
 * @param {TransactionDetailProps} props Complete transaction projection
 * @returns {React.ReactElement} Transaction detail panel
 */
export function TransactionDetail({ transaction }: TransactionDetailProps): React.ReactElement {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <Card className="lg:col-span-7 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-[var(--fg)]">
              {transaction.transactionId}
            </span>
            <CopyButton value={transaction.transactionId} label="Copy transaction reference" />
          </div>
          <StatusBadge status={transaction.status} type="payment" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Value label="Amount" value={<Money amount={transaction.amount} includeFree={false} />} />
          <Value label="Platform fee" value={<Money amount={transaction.platformFee} includeFree={false} />} />
          <Value
            label="Organizer amount"
            value={<Money amount={transaction.organizerAmount} includeFree={false} />}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[var(--line)] pt-5">
          <Value label="Payment method" value={transaction.paymentMethod ?? 'Not recorded'} />
          <Value
            label="Paid at"
            value={transaction.paidAt ? formatDate(transaction.paidAt, 'MMM d, yyyy HH:mm') : 'Not paid'}
          />
          <Value label="Created" value={formatDate(transaction.createdAt, 'MMM d, yyyy HH:mm')} />
          <Value
            label="Order status"
            value={
              transaction.order ? (
                <StatusBadge status={transaction.order.status} type="order" />
              ) : (
                'No linked order'
              )
            }
          />
        </div>
      </Card>

      <div className="lg:col-span-5 space-y-6">
        <Card className="p-6 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">Buyer</h3>
          {transaction.buyer ? (
            <>
              <Value label="Name" value={transaction.buyer.name} />
              {transaction.buyer.username && <Value label="Username" value={`@${transaction.buyer.username}`} />}
              {transaction.buyer.email && <Value label="Email" value={transaction.buyer.email} />}
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">Buyer details are unavailable.</p>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">Event</h3>
          {transaction.event ? (
            <>
              <Value label="Title" value={transaction.event.title} />
              <Value label="Venue" value={transaction.event.location ?? 'Not specified'} />
              <Value
                label="Starts"
                value={
                  transaction.event.startAt
                    ? formatDate(transaction.event.startAt, 'MMM d, yyyy HH:mm')
                    : 'Not specified'
                }
              />
              {transaction.event.organizer && (
                <Value
                  label="Organizer"
                  value={
                    transaction.event.organizer.businessName ?? transaction.event.organizer.name
                  }
                />
              )}
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">Event details are unavailable.</p>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">Tickets</h3>
          {transaction.tickets.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No tickets were issued for this payment.</p>
          ) : (
            <ul className="space-y-2">
              {transaction.tickets.map((ticket) => (
                <li
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2"
                >
                  <span className="font-mono text-xs text-[var(--fg)]">{ticket.ticketCode}</span>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ticket.status} type="ticket" size="sm" />
                    <CopyButton value={ticket.ticketCode} label="Copy ticket code" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/**
 * Renders a labelled detail value as plain text or a supplied React node.
 *
 * @param {{ label: string; value: React.ReactNode }} props Detail label and value
 * @returns {React.ReactElement} Labelled value row
 */
function Value({ label, value }: { label: string; value: React.ReactNode }): React.ReactElement {
  return (
    <div className="space-y-1">
      <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      <span className="block text-sm text-[var(--fg)] break-words">{value}</span>
    </div>
  );
}
