'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { CopyButton, LoadingState } from '@/components/shared';
import { formatDateTime } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import type { ApiError } from '@/types/api';
import type { Ticket, TicketQrResponse } from '../types/ticket.types';

export interface TicketQrProps {
  ticket: Ticket;
  qr?: TicketQrResponse;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
}

/**
 * Renders the signed QR data URL issued by the backend without generating any QR content locally.
 * Used and cancelled passes never present a scannable code.
 *
 * @param {TicketQrProps} props Component properties
 * @param {Ticket} props.ticket Pass whose code is displayed
 * @param {TicketQrResponse} [props.qr] Backend QR payload
 * @param {boolean} [props.isLoading] Whether the QR request is in flight
 * @param {unknown} [props.error] Rejection from the QR request
 * @param {() => void} [props.onRetry] Retry handler for transient failures
 * @returns {React.ReactElement} QR presentation
 */
export function TicketQr({
  ticket,
  qr,
  isLoading = false,
  error,
  onRetry,
}: TicketQrProps): React.ReactElement {
  const apiError = error as ApiError | undefined;
  const isCancelled = ticket.status === 'CANCELLED' || apiError?.status === 409;
  const isUsed = ticket.status === 'USED';
  const checkedInAt = qr?.checkedInAt ?? ticket.checkedInAt;

  if (isCancelled) {
    return (
      <div className="mx-auto max-w-xs rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-5 text-center">
        <AlertCircle size={20} className="mx-auto mb-2 text-[var(--muted)]" />
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
          This pass is no longer valid for entry.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return <LoadingState variant="card" message="Preparing your QR code..." />;
  }

  if (!qr?.qrDataUrl) {
    return (
      <div className="mx-auto max-w-xs rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-5 text-center">
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
          The QR code is unavailable right now.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--fg)]"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className={cn('rounded-2xl bg-white p-4 shadow-inner', isUsed && 'grayscale opacity-60')}>
        {/* Data URLs are not supported by next/image; this image is issued by the backend. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qr.qrDataUrl}
          alt={`QR code for ticket ${ticket.ticketCode}`}
          className="h-56 w-56"
        />
      </div>

      <div className="mt-4 font-mono text-sm font-bold tracking-wider text-[var(--fg)]">
        {ticket.ticketCode}
      </div>
      <div className="mt-2">
        <CopyButton value={ticket.ticketCode} />
      </div>

      {isUsed && checkedInAt && (
        <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-wider text-[var(--muted)]">
          Checked in at {formatDateTime(checkedInAt, 'd MMM yyyy, h:mm a')}
        </p>
      )}

      <p className="mt-3 max-w-xs text-center text-xs leading-relaxed text-[var(--muted)]">
        Show this QR at the entrance. Turn your screen brightness up.
      </p>
    </div>
  );
}
