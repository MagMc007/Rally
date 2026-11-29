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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared';
import { getErrorMessage } from '@/lib/constants/error-codes';
import { platformFeeSchema } from '../schemas/adminSchemas';
import type { PlatformFeePayload } from '../schemas/adminSchemas';

/**
 * Props accepted by the platform fee update dialog.
 */
export interface FeeUpdateDialogProps {
  isOpen: boolean;
  currentRate?: string;
  onClose: () => void;
  onConfirm: (payload: PlatformFeePayload) => void;
  isLoading?: boolean;
  error?: unknown;
}

/**
 * Validates a new commission percentage and confirms that the adjustment only
 * affects future payments before submitting it.
 *
 * @param {FeeUpdateDialogProps} props Dialog state and update callback
 * @returns {React.ReactElement} Fee input and confirmation dialogs
 */
export function FeeUpdateDialog({
  isOpen,
  currentRate,
  onClose,
  onConfirm,
  isLoading = false,
  error,
}: FeeUpdateDialogProps): React.ReactElement {
  const [feePercent, setFeePercent] = useState(currentRate ?? '');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [payload, setPayload] = useState<PlatformFeePayload | null>(null);

  const closeAll = () => {
    setFeePercent(currentRate ?? '');
    setReason('');
    setFieldError(null);
    setPayload(null);
    setIsConfirmOpen(false);
    onClose();
  };

  const handleReview = () => {
    const parsed = platformFeeSchema.safeParse({ feePercent, reason });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Enter a valid percentage.');
      return;
    }

    setFieldError(null);
    setPayload(parsed.data);
    setIsConfirmOpen(true);
  };

  const handleConfirm = () => {
    if (payload) {
      onConfirm(payload);
    }
    closeAll();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeAll()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update platform commission</DialogTitle>
            <DialogDescription>
              Set a rate between 0 and 100 percent with at most two decimal places.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="fee-percent">
                Rate (%)
              </label>
              <Input
                id="fee-percent"
                inputMode="decimal"
                value={feePercent}
                onChange={(event) => {
                  setFeePercent(event.target.value);
                  setFieldError(null);
                }}
                placeholder="5.00"
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? 'fee-percent-error' : undefined}
              />
              {fieldError && (
                <p id="fee-percent-error" role="alert" className="text-xs font-mono text-rose-400">
                  {fieldError}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="fee-reason">
                Reason (optional)
              </label>
              <Textarea
                id="fee-reason"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Explain this adjustment..."
              />
            </div>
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
            <Button type="button" size="sm" onClick={handleReview}>
              Review rate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm commission update"
        description={`Set the platform commission to ${payload?.feePercent ?? feePercent}%? This affects future payments only; completed payments keep their recorded fee.`}
        confirmLabel="Update rate"
        isLoading={isLoading}
      />
    </>
  );
}
