'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/constants/error-codes';
import { useGetPlatformFeesQuery, useUpdatePlatformFeeMutation } from '../api/adminApi';
import type { PlatformFeePayload } from '../schemas/adminSchemas';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { FeeUpdateDialog } from './FeeUpdateDialog';
import { PlatformFeeCard } from './PlatformFeeCard';
import { Button } from '@/components/ui/button';

/**
 * Platform commission configuration. A successful update invalidates the fee
 * query so the new rate and its history entry are refetched from the backend.
 *
 * @returns {React.ReactElement} Platform fees view
 */
export function AdminPlatformFeesView(): React.ReactElement {
  const { data, isLoading, error, refetch } = useGetPlatformFeesQuery();
  const [updateFee, { isLoading: isUpdating }] = useUpdatePlatformFeeMutation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [mutationError, setMutationError] = useState<unknown>(null);

  const handleUpdate = async (payload: PlatformFeePayload) => {
    try {
      const result = await updateFee(payload).unwrap();
      toast.success(`Commission updated to ${result.currentRate}%. Future payments only.`);
      setMutationError(null);
      setIsDialogOpen(false);
      void refetch();
    } catch (updateFailure) {
      setMutationError(updateFailure);
      toast.error(getErrorMessage(updateFailure));
    }
  };

  return (
    <AdminPageShell
      title="Platform Fees"
      kicker="Commission Configuration"
      description="Review the active commission rate, collected totals and every recorded adjustment."
      actions={
        <Button type="button" size="sm" onClick={() => setIsDialogOpen(true)} disabled={!data}>
          Update rate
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
        emptyTitle="Fee configuration unavailable"
        emptyDescription="Platform fee settings could not be loaded."
      >
        {data ? <PlatformFeeCard data={data} isLoading={isLoading} /> : null}
      </AdminStateBoundary>

      <FeeUpdateDialog
        isOpen={isDialogOpen}
        currentRate={data?.currentRate}
        onClose={() => {
          setIsDialogOpen(false);
          setMutationError(null);
        }}
        onConfirm={(payload) => {
          void handleUpdate(payload);
        }}
        isLoading={isUpdating}
        error={mutationError}
      />
    </AdminPageShell>
  );
}
