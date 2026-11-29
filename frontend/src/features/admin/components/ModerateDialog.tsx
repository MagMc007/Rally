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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared';
import { getErrorMessage } from '@/lib/constants/error-codes';
import type { EventSummary, ModerateEventAction } from '@/features/events';
import { moderateEventSchema } from '../schemas/adminSchemas';

/**
 * Props accepted by the event moderation dialog.
 */
export interface ModerateDialogProps {
  event: EventSummary | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (action: ModerateEventAction, reason?: string) => void;
  isLoading?: boolean;
  error?: unknown;
}

const ACTIONS: ModerateEventAction[] = ['APPROVE', 'FLAG', 'REMOVE'];

/**
 * Collects a moderation action and its conditional reason before requesting a
 * final confirmation. Approval requires no reason; flagging and removal do.
 *
 * @param {ModerateDialogProps} props Target event, dialog state and callback
 * @returns {React.ReactElement} Moderation input and confirmation dialogs
 */
export function ModerateDialog({
  event,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  error,
}: ModerateDialogProps): React.ReactElement {
  const [action, setAction] = useState<ModerateEventAction>('APPROVE');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const closeAll = () => {
    setAction('APPROVE');
    setReason('');
    setFieldError(null);
    setIsConfirmOpen(false);
    onClose();
  };

  const handleReview = () => {
    const parsed = moderateEventSchema.safeParse({
      action,
      reason: reason.trim() ? reason.trim() : null,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'A reason is required.');
      return;
    }

    setFieldError(null);
    setIsConfirmOpen(true);
  };

  const handleConfirm = () => {
    onConfirm(action, reason.trim() || undefined);
    closeAll();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeAll()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Moderate event</DialogTitle>
            <DialogDescription>
              Choose the moderation outcome for {event?.title ?? 'this event'}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="moderation-action">
                Action
              </label>
              <Select
                value={action}
                onValueChange={(value) => {
                  setAction(value as ModerateEventAction);
                  setFieldError(null);
                }}
              >
                <SelectTrigger id="moderation-action">
                  <SelectValue placeholder="Select an action" />
                </SelectTrigger>
                <SelectContent>
                  {ACTIONS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value.charAt(0) + value.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="moderation-reason">
                Reason {action === 'APPROVE' ? '(optional)' : '(required)'}
              </label>
              <Textarea
                id="moderation-reason"
                rows={3}
                value={reason}
                onChange={(changeEvent) => {
                  setReason(changeEvent.target.value);
                  setFieldError(null);
                }}
                placeholder="Explain the moderation decision..."
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? 'moderation-reason-error' : undefined}
              />
              {fieldError && (
                <p id="moderation-reason-error" role="alert" className="text-xs font-mono text-rose-400">
                  {fieldError}
                </p>
              )}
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
              Review action
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm moderation"
        description={`Apply ${action.toLowerCase()} to ${event?.title ?? 'this event'}?${reason.trim() ? ` Reason: ${reason.trim()}` : ''}`}
        confirmLabel={action === 'REMOVE' ? 'Remove event' : 'Apply action'}
        variant={action === 'REMOVE' ? 'destructive' : 'default'}
        isLoading={isLoading}
      />
    </>
  );
}
