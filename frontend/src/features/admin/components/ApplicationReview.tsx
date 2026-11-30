'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, StatusBadge } from '@/components/shared';
import { sanitizeUrl } from '@/lib/utils/url';
import { formatDate } from '@/lib/utils/date';
import { getErrorMessage } from '@/lib/constants/error-codes';
import type { OrganizerApplication } from '@/features/organizer';
import { RejectApplicationDialog } from './RejectApplicationDialog';

/**
 * Props accepted by the application review panel.
 */
export interface ApplicationReviewProps {
  application: OrganizerApplication;
  onApprove: () => void;
  onReject: (reason: string) => void;
  isLoading?: boolean;
  error?: unknown;
}

/**
 * Displays one organizer application and gates the irreversible approve/reject
 * actions behind confirmation dialogs. All applicant text is rendered as text.
 *
 * @param {ApplicationReviewProps} props Application record and review callbacks
 * @returns {React.ReactElement} Application review panel
 */
export function ApplicationReview({
  application,
  onApprove,
  onReject,
  isLoading = false,
  error,
}: ApplicationReviewProps): React.ReactElement {
  const [isApproveOpen, setIsApproveOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const isPending = application.status === 'PENDING';
  const documentUrl = sanitizeUrl(application.documentUrl);

  return (
    <Card className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
            {application.businessName}
          </h2>
          <p className="mt-1 text-xs font-mono text-[var(--muted)]">
            Submitted {formatDate(application.submittedAt, 'MMM d, yyyy')}
          </p>
        </div>
        <StatusBadge status={application.status} type="verification" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5 text-sm">
        <Detail label="Applicant" value={application.user?.name ?? application.applicantEmail} />
        <Detail label="Email" value={application.applicantEmail} />
        <Detail label="Phone" value={application.phone ?? 'Not provided'} />
        <Detail label="Reviewed" value={application.reviewedAt ? formatDate(application.reviewedAt, 'MMM d, yyyy') : 'Not reviewed'} />
        {application.reviewer && <Detail label="Reviewer" value={application.reviewer.name} />}
        {application.rejectionReason && (
          <Detail label="Rejection reason" value={application.rejectionReason} />
        )}
      </div>

      {application.description && (
        <div className="space-y-2">
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Description
          </span>
          <p className="text-sm text-[var(--fg)] whitespace-pre-line leading-relaxed">
            {application.description}
          </p>
        </div>
      )}

      {documentUrl && (
        <a
          href={documentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-sky-400 hover:text-sky-300 underline underline-offset-4"
        >
          View supporting document
        </a>
      )}

      {error ? (
        <p role="alert" className="text-xs font-mono text-rose-400 leading-relaxed">
          {getErrorMessage(error)}
        </p>
      ) : null}

      {isPending ? (
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--line)]">
          <Button type="button" onClick={() => setIsApproveOpen(true)} disabled={isLoading}>
            Approve and grant role
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setIsRejectOpen(true)}
            disabled={isLoading}
          >
            Reject
          </Button>
        </div>
      ) : (
        <p className="pt-2 border-t border-[var(--line)] text-xs font-mono text-[var(--muted)]">
          This application has already been reviewed.
        </p>
      )}

      <ConfirmDialog
        isOpen={isApproveOpen}
        onClose={() => setIsApproveOpen(false)}
        onConfirm={onApprove}
        title="Approve organizer application"
        description={`Grant organizer access to ${application.user?.name ?? application.applicantEmail}? This change takes effect on their next request.`}
        confirmLabel="Approve application"
        isLoading={isLoading}
      />

      <RejectApplicationDialog
        isOpen={isRejectOpen}
        businessName={application.businessName}
        onClose={() => setIsRejectOpen(false)}
        onConfirm={onReject}
        isLoading={isLoading}
        error={error}
      />
    </Card>
  );
}

/**
 * Renders a labelled review detail as plain text.
 *
 * @param {{ label: string; value: string }} props Detail label and value
 * @returns {React.ReactElement} Labelled detail row
 */
function Detail({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="space-y-1">
      <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      <span className="block text-[var(--fg)] break-words">{value}</span>
    </div>
  );
}
