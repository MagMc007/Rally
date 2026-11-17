'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { ShieldCheck, Clock, XCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/lib/constants/routes';
import { baseApi } from '@/lib/api/baseApi';
import type { OrganizerApplication } from '../types/organizer.types';

export interface ApplicationStatusCardProps {
  application: OrganizerApplication;
  onReapply?: () => void;
  isReapplying?: boolean;
}

/**
 * Visual status card presenting the current review outcome of an organizer application.
 * Renders distinct states for PENDING, APPROVED, and REJECTED applications.
 *
 * @param {ApplicationStatusCardProps} props Application record and reapply trigger
 * @returns {React.ReactElement} Styled status representation
 */
export function ApplicationStatusCard({
  application,
  onReapply,
  isReapplying = false,
}: ApplicationStatusCardProps): React.ReactElement {
  const router = useRouter();
  const dispatch = useDispatch();

  /**
   * Refetches user authentication session to ensure newly granted ORGANIZER role
   * is reflected across client state before routing to organizer dashboard.
   */
  const handleGoToDashboard = () => {
    dispatch(baseApi.util.invalidateTags(['Auth', 'Me']));
    router.push(ROUTES.ORGANIZER.DASHBOARD);
  };

  if (application.status === 'APPROVED') {
    return (
      <div className="p-6 sm:p-8 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-start gap-5 shadow-lg">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0">
          <ShieldCheck size={28} />
        </div>
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="success" dot>
              Verified & Approved
            </Badge>
            <span className="font-mono text-xs text-[var(--muted)]">
              Application ID: {application.id.slice(0, 8)}
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
            {application.businessName || 'Approved Event Promoter'}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed max-w-2xl">
            Your account is fully verified. You can publish public events, collect Birr payments via
            Chapa, and receive automatic weekly bank settlements.
          </p>
          <div className="pt-2">
            <button
              onClick={handleGoToDashboard}
              className="px-5 py-2.5 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:opacity-90 transition-opacity flex items-center gap-2"
            >
              <span>Go to Organizer Dashboard</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (application.status === 'PENDING') {
    return (
      <div className="p-6 sm:p-8 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start gap-5 shadow-lg">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0">
          <Clock size={28} />
        </div>
        <div className="flex-1 space-y-3">
          <Badge variant="warning" dot>
            Review in Progress
          </Badge>
          <h3 className="text-xl sm:text-2xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
            Application Under Review
          </h3>
          <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed max-w-2xl">
            We received your organization credentials for <strong>{application.businessName}</strong>.
            Our compliance operations team reviews submissions within 1 business day.
          </p>
          {application.submittedAt && (
            <p className="text-xs font-mono text-[var(--muted)]">
              Submitted on{' '}
              {new Date(application.submittedAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          )}
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-mono text-amber-300 max-w-xl">
            Tip: Platform administrators can review and approve pending applications directly from the
            Super Admin applications dashboard.
          </div>
        </div>
      </div>
    );
  }

  // REJECTED state
  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row items-start gap-5 shadow-lg">
      <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center flex-shrink-0">
        <XCircle size={28} />
      </div>
      <div className="flex-1 space-y-3">
        <Badge variant="danger" dot>
          Action Required
        </Badge>
        <h3 className="text-xl sm:text-2xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
          Application Could Not Be Approved
        </h3>
        {application.rejectionReason ? (
          <div className="p-4 rounded-xl bg-[var(--surface)] border border-rose-500/30 space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-rose-400 font-bold block">
              Reason Provided by Compliance Reviewer:
            </span>
            <p className="text-xs text-[var(--fg)] leading-relaxed font-mono">
              {application.rejectionReason}
            </p>
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
            The submitted credentials could not be matched against current municipal trade records.
            Please review your details and re-submit.
          </p>
        )}
        {onReapply && !isReapplying && (
          <div className="pt-2">
            <button
              onClick={onReapply}
              className="px-5 py-2.5 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:opacity-90 transition-opacity flex items-center gap-2"
            >
              <RefreshCw size={14} />
              <span>Modify & Reapply</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

