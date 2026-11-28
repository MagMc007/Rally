'use client';

import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { QrCode } from 'lucide-react';
import { useCheckInMutation } from '../api/ticketsApi';
import { resolveCheckInOutcome } from '../utils/checkInResult';
import {
  initialScanHistoryState,
  scanHistoryReducer,
} from '../utils/scanHistory';
import type { CheckInOutcome } from '../types/checkIn.types';
import { CheckInResult } from './CheckInResult';
import { ScanHistory } from './ScanHistory';

/** Delay before the scanner resumes after a result is shown. */
const AUTO_RESUME_MS = 4000;

/** Controls supplied to the camera slot rendered by the host page. */
export interface ScannerSlotProps {
  onDecode: (token: string) => void;
  paused: boolean;
}

/** Properties accepted by the check-in workspace. */
export interface CheckInViewProps {
  eventId: string;
  eventTitle: string;
  renderScanner: (props: ScannerSlotProps) => React.ReactNode;
}

/**
 * Coordinates scanning, redemption, result display and session history.
 * The scanner pauses while a request is in flight and while a result is shown;
 * a successful redemption is the only event appended to the history.
 *
 * @param {CheckInViewProps} props Event context and the deferred camera slot
 * @returns {React.ReactElement} Door check-in workspace
 */
export function CheckInView({
  eventId,
  eventTitle,
  renderScanner,
}: CheckInViewProps): React.ReactElement {
  const [checkIn, { isLoading: isCheckingIn }] = useCheckInMutation();
  const [outcome, setOutcome] = useState<CheckInOutcome>({ kind: 'idle' });
  const [history, dispatchHistory] = useReducer(scanHistoryReducer, initialScanHistoryState);
  const [isPaused, setIsPaused] = useState(false);

  const handleDecode = useCallback(
    async (token: string) => {
      setIsPaused(true);

      try {
        const result = await checkIn({ qrToken: token, eventId }).unwrap();
        const next = resolveCheckInOutcome(result);
        setOutcome(next);
        dispatchHistory({
          type: 'record',
          token,
          outcome: next,
          recordedAt: new Date().toISOString(),
        });
      } catch (rejection) {
        setOutcome(resolveCheckInOutcome(undefined, rejection));
      }
    },
    [checkIn, eventId]
  );

  const handleScanNext = useCallback(() => {
    setOutcome({ kind: 'idle' });
    setIsPaused(false);
  }, []);

  useEffect(() => {
    if (outcome.kind === 'idle') {
      return;
    }
    const timer = window.setTimeout(() => {
      setOutcome({ kind: 'idle' });
      setIsPaused(false);
    }, AUTO_RESUME_MS);
    return () => window.clearTimeout(timer);
  }, [outcome]);

  const scannedTotal = history.successCount + history.rejectedCount;
  const admittedPercent =
    scannedTotal === 0 ? 0 : Math.round((history.successCount / scannedTotal) * 100);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-6 border-b border-[var(--line)] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-emerald-400">
            Live Door Control · {eventTitle}
          </span>
          <h4 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-tight text-[var(--fg)] sm:text-5xl">
            SCAN TICKETS.
          </h4>
          <p className="mt-2 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--muted)]">
            {isCheckingIn ? 'CHECKING IN…' : 'ONE TICKET, ONE ENTRY'}
          </p>
        </div>

        <div className="min-w-[180px] self-start rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 md:self-auto">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            Admitted at door
          </span>
          <div className="font-mono text-3xl font-extrabold text-[var(--fg)]">
            {history.successCount}
            <span className="ml-2 text-base font-normal text-[var(--muted)]">
              / {scannedTotal} ({admittedPercent}%)
            </span>
          </div>
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg)]">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all"
              style={{ width: `${admittedPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <section className="space-y-5 rounded-3xl border border-[var(--fg)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <QrCode size={18} />
              </div>
              <div>
                <h4 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--fg)]">
                  Optical Viewfinder
                </h4>
                <p className="font-mono text-[0.65rem] text-[var(--muted)]">
                  High-speed camera verification for gate staff
                </p>
              </div>
            </div>

            {renderScanner({ onDecode: handleDecode, paused: isPaused || isCheckingIn })}
          </section>

          <CheckInResult
            outcome={outcome}
            onScanNext={outcome.kind === 'idle' ? undefined : handleScanNext}
          />
        </div>

        <div className="lg:col-span-5">
          <ScanHistory state={history} />
        </div>
      </div>
    </div>
  );
}
