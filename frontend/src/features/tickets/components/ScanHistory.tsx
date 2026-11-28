'use client';

import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { formatDateTime } from '@/lib/utils/date';
import type { CheckInOutcome } from '../types/checkIn.types';
import type { ScanHistoryState } from '../utils/scanHistory';

/** Properties accepted by the session history card. */
export interface ScanHistoryProps {
  /** Local scan records and counters for the current door session. */
  state: ScanHistoryState;
}

/** Short labels shown beside each recorded attempt. */
const OUTCOME_LABELS: Record<CheckInOutcome['kind'], string> = {
  idle: 'Pending',
  success: 'Admitted',
  'already-used': 'Already used',
  'invalid-qr': 'Invalid QR',
  'wrong-event': 'Wrong event',
  'not-found': 'Not found',
  forbidden: 'No access',
  cancelled: 'Not valid',
  'rate-limited': 'Rate limited',
  error: 'Not completed',
};

/**
 * Displays the session-only scan log with admitted and rejected totals.
 * These records are feedback for door staff and never authorize entry.
 *
 * @param {ScanHistoryProps} props Component properties
 * @returns {React.ReactElement} Session history card
 */
export function ScanHistory({ state }: ScanHistoryProps): React.ReactElement {
  const total = state.successCount + state.rejectedCount;
  const admittedPercent = total === 0 ? 0 : Math.round((state.successCount / total) * 100);

  return (
    <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--fg)]">
            SESSION SCAN LOG
          </h4>
          <p className="mt-1 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--muted)]">
            Feedback for this device only
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <CheckCircle2 size={14} />
            <strong>{state.successCount}</strong> admitted
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <XCircle size={14} />
            <strong>{state.rejectedCount}</strong> rejected
          </span>
        </div>
      </div>

      <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[var(--bg)]">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all"
          style={{ width: `${admittedPercent}%` }}
        />
      </div>

      <div className="mt-5 divide-y divide-[var(--line)]">
        {state.entries.length === 0 ? (
          <p className="py-8 text-center font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            No scans recorded yet.
          </p>
        ) : (
          state.entries.map((entry, index) => (
            <div key={`${entry.recordedAt}-${index}`} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <span className="block truncate font-mono text-xs font-bold text-[var(--fg)]">
                  {entry.token}
                </span>
                <span className="block font-mono text-[0.65rem] text-[var(--muted)]">
                  {formatDateTime(entry.recordedAt, 'HH:mm:ss')}
                </span>
              </div>
              <span
                className={
                  entry.outcome.kind === 'success'
                    ? 'shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-wider text-emerald-300'
                    : 'shrink-0 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]'
                }
              >
                {OUTCOME_LABELS[entry.outcome.kind]}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
