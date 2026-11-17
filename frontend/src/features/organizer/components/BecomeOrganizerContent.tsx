'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useDispatch } from 'react-redux';
import { ShieldCheck, ArrowRight, AlertCircle, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/lib/constants/routes';
import { baseApi } from '@/lib/api/baseApi';
import { useSession } from '@/features/auth';
import { useGetMyApplicationQuery } from '../api/organizerApi';
import { ApplicationStatusCard } from './ApplicationStatusCard';
import { ApplicationForm } from './ApplicationForm';

/**
 * Organizer onboarding and verification view.
 * Displays application status machine (NONE, PENDING, REJECTED, APPROVED),
 * enables re-application upon rejection, and synchronizes role state upon approval.
 *
 * @returns {React.ReactElement} Organizer verification view
 */
export function BecomeOrganizerContent(): React.ReactElement {
  const dispatch = useDispatch();
  const { role, refetch: refetchSession } = useSession();
  const {
    data: application,
    isLoading,
    isError,
    refetch,
  } = useGetMyApplicationQuery();

  const [showReapplyForm, setShowReapplyForm] = useState(false);

  // Invalidate session cache when application is APPROVED so role promotion takes effect immediately
  useEffect(() => {
    if (application?.status === 'APPROVED') {
      dispatch(baseApi.util.invalidateTags(['Auth', 'Me']));
      refetchSession();
    }
  }, [application?.status, dispatch, refetchSession]);

  // Window focus listener to refresh application state and sync session
  useEffect(() => {
    const handleFocus = () => {
      refetch();
      if (application?.status === 'APPROVED') {
        dispatch(baseApi.util.invalidateTags(['Auth', 'Me']));
        refetchSession();
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [application?.status, refetch, dispatch, refetchSession]);

  if (isLoading) {
    return (
      <div className="wrap py-8 sm:py-12 max-w-4xl space-y-8">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-40 bg-[var(--surface)] rounded" />
          <div className="h-10 w-64 bg-[var(--surface)] rounded-xl" />
          <div className="h-4 w-96 bg-[var(--surface)] rounded" />
        </div>
        <div className="h-64 bg-[var(--surface)] rounded-3xl animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="wrap py-8 sm:py-12 max-w-4xl">
        <div className="p-6 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-rose-400 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={20} />
            <h3 className="font-bold font-display uppercase tracking-tight">
              Unable to load application status
            </h3>
          </div>
          <p className="text-xs">There was an issue contacting the compliance service.</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold flex items-center gap-2"
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const isAlreadyOrganizer = role === 'ORGANIZER' || role === 'ADMIN';

  return (
    <div className="wrap py-8 sm:py-12 max-w-4xl space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-[var(--line)]">
        <span className="font-mono text-xs uppercase tracking-wider text-sky-400 font-bold">
          Compliance & Identity Verification
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
          Organizer Verification
        </h1>
        <p className="text-sm text-[var(--muted)] mt-2">
          Every event organizer on Rally is reviewed by our operations team before publishing paid
          tickets and receiving Chapa settlements.
        </p>
      </div>

      {/* Case 1: Caller is already an Organizer or Admin */}
      {isAlreadyOrganizer && !application && (
        <div className="p-6 sm:p-8 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-start gap-5 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0">
            <ShieldCheck size={28} />
          </div>
          <div className="space-y-3 flex-1">
            <Badge variant="success" dot>
              Verified Organizer
            </Badge>
            <h3 className="text-2xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
              You Have Active Organizer Privileges
            </h3>
            <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed max-w-xl">
              Your account has full event creation and ticketing privileges. You can publish public
              events and manage ticket sales from your organizer dashboard.
            </p>
            <div className="pt-2">
              <Link
                href={ROUTES.ORGANIZER.DASHBOARD}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:opacity-90 transition-opacity"
              >
                <span>Open Organizer Dashboard</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Case 2: Existing Application Present (PENDING, APPROVED, or REJECTED) */}
      {application && (
        <div className="space-y-8">
          <ApplicationStatusCard
            application={application}
            onReapply={() => setShowReapplyForm(true)}
            isReapplying={showReapplyForm}
          />

          {application.status === 'REJECTED' && (showReapplyForm || true) && (
            <ApplicationForm
              initialData={{
                businessName: application.businessName,
                phone: application.phone || '',
                description: application.description || '',
                documentUrl: application.documentUrl || '',
              }}
              isReapply
              onSuccess={() => {
                setShowReapplyForm(false);
                refetch();
              }}
            />
          )}
        </div>
      )}

      {/* Case 3: Fresh Application (No previous application) */}
      {!application && !isAlreadyOrganizer && (
        <ApplicationForm onSuccess={() => refetch()} />
      )}
    </div>
  );
}

