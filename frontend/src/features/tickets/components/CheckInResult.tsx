'use client';

import React from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CircleAlert,
  Clock,
  RefreshCw,
  ShieldAlert,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/date';
import type { CheckInOutcome } from '../types/checkIn.types';

/** Properties accepted by the result banner. */
export interface CheckInResultProps {
  /** Outcome produced by the most recent scan attempt. */
  outcome: CheckInOutcome;
  /** Optional handler that clears the result and resumes scanning. */
  onScanNext?: () => void;
}

type PresentableKind = Exclude<CheckInOutcome['kind'], 'idle'>;

interface ResultPresentation {
  title: string;
  icon: LucideIcon;
  panelClass: string;
  iconClass: string;
}

/** Display copy and accent classes for every non-idle outcome. */
const RESULT_PRESENTATION: Record<PresentableKind, ResultPresentation> = {
  success: {
    title: 'VALID TICKET',
    icon: CheckCircle2,
    panelClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    iconClass: 'text-emerald-400',
  },
  'already-used': {
    title: 'ALREADY USED',
    icon: AlertTriangle,
    panelClass: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    iconClass: 'text-amber-400',
  },
  'invalid-qr': {
    title: 'FORGED OR INVALID',
    icon: XCircle,
    panelClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    iconClass: 'text-rose-400',
  },
  'wrong-event': {
    title: 'WRONG EVENT',
    icon: XCircle,
    panelClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    iconClass: 'text-rose-400',
  },
  'not-found': {
    title: 'TICKET NOT FOUND',
    icon: CircleAlert,
    panelClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    iconClass: 'text-rose-400',
  },
  forbidden: {
    title: 'NO ACCESS TO THIS EVENT',
    icon: ShieldAlert,
    panelClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    iconClass: 'text-rose-400',
  },
  cancelled: {
    title: 'PASS NOT VALID',
    icon: Ban,
    panelClass: 'border-[var(--line)] bg-[var(--surface)] text-[var(--fg)]',
    iconClass: 'text-[var(--muted)]',
  },
  'rate-limited': {
    title: 'TOO MANY SCANS',
    icon: Clock,
    panelClass: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    iconClass: 'text-amber-400',
  },
  error: {
    title: 'SCAN NOT COMPLETED',
    icon: RefreshCw,
    panelClass: 'border-[var(--line)] bg-[var(--surface)] text-[var(--fg)]',
    iconClass: 'text-[var(--muted)]',
  },
};

/**
 * Presents a single scan outcome with an icon, explicit text and an accent.
 * Status is never conveyed by colour alone.
 *
 * @param {CheckInResultProps} props Component properties
 * @returns {React.ReactElement | null} Result banner, or nothing while idle
 */
export function CheckInResult({
  outcome,
  onScanNext,
}: CheckInResultProps): React.ReactElement | null {
  if (outcome.kind === 'idle') {
    return null;
  }

  const presentation = RESULT_PRESENTATION[outcome.kind];
  const Icon = presentation.icon;
  const message =
    outcome.kind === 'success' ? 'Ticket verified. Admit one.' : outcome.message;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4 transition-all animate-fade-in sm:flex-row sm:items-start',
        presentation.panelClass
      )}
    >
      <Icon size={24} className={cn('mt-0.5 shrink-0', presentation.iconClass)} />

      <div className="min-w-0 flex-1 space-y-1">
        <h4 className="font-mono text-sm font-extrabold uppercase tracking-wider">
          {presentation.title}
        </h4>
        <p className="text-sm opacity-90">{message}</p>

        {outcome.kind === 'success' && (
          <p className="font-mono text-[0.7rem] opacity-80">
            Attendee: <strong>{outcome.result.attendeeName}</strong> · Tier:{' '}
            <strong>{outcome.result.ticketTypeName}</strong> · Ref: {outcome.result.ticketCode}
          </p>
        )}

        {outcome.kind === 'already-used' && outcome.checkedInAt && (
          <p className="font-mono text-[0.7rem] opacity-80">
            Checked in at {formatDateTime(outcome.checkedInAt, 'd MMM yyyy, h:mm a')}
          </p>
        )}
      </div>

      {onScanNext && (
        <button
          type="button"
          onClick={onScanNext}
          className="shrink-0 self-start rounded-full border border-current px-4 py-2 font-mono text-[0.68rem] font-bold uppercase tracking-wider transition-opacity hover:opacity-80"
        >
          SCAN NEXT
        </button>
      )}
    </div>
  );
}
