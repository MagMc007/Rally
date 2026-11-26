'use client';

import React, { useCallback, useReducer, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { QrCode } from 'lucide-react';
import { useGetEventQuery } from '@/features/events/api/eventsApi';
import { useCheckInMutation } from '@/features/tickets/api/ticketsApi';
import { CheckInResult } from '@/features/tickets/components/CheckInResult';
import { ScanHistory } from '@/features/tickets/components/ScanHistory';
import { resolveCheckInOutcome } from '@/features/tickets/utils/checkInResult';
import {
  initialScanHistoryState,
  scanHistoryReducer,
} from '@/features/tickets/utils/scanHistory';
import type { CheckInOutcome } from '@/features/tickets/types/checkIn.types';
import { ErrorState, ForbiddenState, LoadingState } from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { ApiError } from '@/types/api';

const QrScanner = dynamic(
  () => import('@/features/tickets/components/QrScanner').then((module) => module.QrScanner),
  {
    ssr: false,
    loading: () => <LoadingState variant="card" message="Preparing the scanner..." />,
  }
);

/**
 * Door check-in workspace for a single event.
 * The scanner local component is deferred to the browser because it owns a camera.
 *
 * @returns {React.ReactElement} Scanner, result banner and session history
 */
export default function OrganizerEventCheckInPage(): React.ReactElement {
  const params = useParams();
  const eventId = params.eventId as string;

  const {
    data: event,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetEventQuery(eventId, { skip: !eventId });
  const [checkIn, { isLoading: isCheckingIn }] = useCheckInMutation();

  const [outcome, setOutcome] = useState<CheckInOutcome>({ kind: 'idle' });
  const [history, dispatchHistory] = useReducer(scanHistoryReducer, initialScanHistoryState);
  const [isPaused, setIsPaused] = useState(false);
  const processingRef = useRef(false);

  const handleDecode = useCallback(
    async (token: string) => {
      if (processingRef.current) {
        return;
      }
      processingRef.current = true;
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
        const next = resolveCheckInOutcome(undefined, rejection);
        setOutcome(next);
        dispatchHistory({
          type: 'record',
          token,
          outcome: next,
          recordedAt: new Date().toISOString(),
        });
      } finally {
        processingRef.current = false;
      }
    },
    [checkIn, eventId]
  );

  const handleScanNext = useCallback(() => {
    setOutcome({ kind: 'idle' });
    setIsPaused(false);
  }, []);

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading event..." />
      </div>
    );
  }

  const apiError = error as ApiError | undefined;
  if (isError || !event) {
    if (apiError?.status === 403) {
      return (
        <ForbiddenState
          variant="inline"
          title="Not your event"
          message="You do not have permission to check in tickets for this event."
          onReturnHome={() => {
            window.location.assign(ROUTES.ORGANIZER.EVENTS);
          }}
        />
      );
    }

    return (
      <ErrorState
        title="Event unavailable"
        error="Could not load this event for check-in."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const scannedTotal = history.successCount + history.rejectedCount;
  const admittedPercent = scannedTotal === 0 ? 0 : Math.round((history.successCount / scannedTotal) * 100);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-6 border-b border-[var(--line)] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-emerald-400">
            Live Door Control · {event.title}
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-tight text-[var(--fg)] sm:text-5xl">
            SCAN TICKETS.
          </h1>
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
                <h2 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--fg)]">
                  Optical Viewfinder
                </h2>
                <p className="font-mono text-[0.65rem] text-[var(--muted)]">
                  High-speed camera verification for gate staff
                </p>
              </div>
            </div>

            <QrScanner onDecode={handleDecode} paused={isPaused || isCheckingIn} />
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
