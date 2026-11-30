'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared';
import { getErrorMessage } from '@/lib/constants/error-codes';
import { rejectApplicationSchema } from '../schemas/adminSchemas';

/**
 * Props accepted by the application rejection dialog.
 */
export interface RejectApplicationDialogProps {
  isOpen: boolean;
  businessName?: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isLoading?: boolean;
  error?: unknown;
}

/**
 * Collects a mandatory rejection reason and asks for a second confirmation
 * before an organizer application is rejected.
 *
 * @param {RejectApplicationDialogProps} props Dialog state and rejection callback
 * @returns {React.ReactElement} Reason input and confirmation dialogs
 */
export function RejectApplicationDialog({
  isOpen,
  businessName,
  onClose,
  onConfirm,
  isLoading = false,
  error,
}: RejectApplicationDialogProps): React.ReactElement {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const closeAll = () => {
    setReason('');
    setFieldError(null);
    setIsConfirmOpen(false);
    onClose();
  };

  const handleReview = () => {
    const parsed = rejectApplicationSchema.safeParse({ rejectionReason: reason });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'A reason is required.');
      return;
    }

    setFieldError(null);
    setIsConfirmOpen(true);
  };

  const handleConfirm = () => {
    onConfirm(reason.trim());
    closeAll();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeAll()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject application</DialogTitle>
            <DialogDescription>
              Explain why {businessName ?? 'this application'} cannot be approved. The applicant
              will see this reason.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="reject-reason">
              Reason
            </label>
            <Textarea
              id="reject-reason"
              rows={4}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setFieldError(null);
              }}
              placeholder="Describe what could not be verified..."
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? 'reject-reason-error' : undefined}
            />
            {fieldError && (
              <p id="reject-reason-error" role="alert" className="text-xs font-mono text-rose-400">
                {fieldError}
              </p>
            )}
          </div>

          {error ? (
            <p role="alert" className="text-xs font-mono text-rose-400 leading-relaxed">
              {getErrorMessage(error)}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" size="sm" onClick={closeAll} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={handleReview}>
              Review rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm rejection"
        description={`Reject ${businessName ?? 'this application'} with the recorded reason? The applicant will be notified.`}
        confirmLabel="Reject application"
        variant="destructive"
        isLoading={isLoading}
      />
    </>
  );
}
