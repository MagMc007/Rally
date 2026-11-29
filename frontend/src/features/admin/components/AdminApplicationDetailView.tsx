'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { isApiError } from '@/lib/api/errors';
import { baseApi } from '@/lib/api/baseApi';
import { getErrorMessage } from '@/lib/constants/error-codes';
import { ROUTES } from '@/lib/constants/routes';
import { useAppDispatch } from '@/store/hooks';
import {
  useApproveApplicationMutation,
  useGetApplicationByIdQuery,
  useRejectApplicationMutation,
} from '@/features/organizer';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { ApplicationReview } from './ApplicationReview';

/**
 * Review screen for one organizer verification application. Approval and
 * rejection refresh the session cache so role changes surface without logout.
 *
 * @returns {React.ReactElement} Application review view
 */
export function AdminApplicationDetailView(): React.ReactElement {
  const params = useParams();
  const applicationId = params.applicationId as string;
  const dispatch = useAppDispatch();

  const { data, isLoading, error, refetch } = useGetApplicationByIdQuery(applicationId);
  const [approve, { isLoading: isApproving }] = useApproveApplicationMutation();
  const [reject, { isLoading: isRejecting }] = useRejectApplicationMutation();
  const [mutationError, setMutationError] = useState<unknown>(null);
  const isMutating = isApproving || isRejecting;

  const handleReviewed = () => {
    dispatch(baseApi.util.invalidateTags(['Me']));
    setMutationError(null);
  };

  const handleApprove = async () => {
    try {
      await approve(applicationId).unwrap();
      toast.success('Application approved. Organizer access is now active.');
      handleReviewed();
    } catch (reviewFailure) {
      setMutationError(reviewFailure);
      if (isApiError(reviewFailure) && reviewFailure.status === 409) {
        toast.info('This application has already been reviewed. Showing its current state.');
        void refetch();
      } else {
        toast.error(getErrorMessage(reviewFailure));
      }
    }
  };

  const handleReject = async (rejectionReason: string) => {
    try {
      await reject({ id: applicationId, rejectionReason }).unwrap();
      toast.success('Application rejected. The applicant has been notified.');
      handleReviewed();
    } catch (reviewFailure) {
      setMutationError(reviewFailure);
      if (isApiError(reviewFailure) && reviewFailure.status === 409) {
        toast.info('This application has already been reviewed. Showing its current state.');
        void refetch();
      } else {
        toast.error(getErrorMessage(reviewFailure));
      }
    }
  };

  return (
    <AdminPageShell
      title="Application Review"
      kicker="Verification Decision"
      description="Inspect applicant details and approve or reject the verification request."
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href={ROUTES.ADMIN.APPLICATIONS}>Back to applications</Link>
        </Button>
      }
    >
      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="Application unavailable"
        emptyDescription="This application could not be found."
      >
        {data ? (
          <ApplicationReview
            application={data}
            onApprove={() => {
              void handleApprove();
            }}
            onReject={(reason) => {
              void handleReject(reason);
            }}
            isLoading={isMutating}
            error={mutationError}
          />
        ) : null}
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
