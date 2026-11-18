'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Check, Sparkles, AlertCircle } from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { usePublishEventMutation } from '../api/eventsApi';
import type { EventStatus } from '@/types/common';
import type { ApiError } from '@/types/api';

export interface PublishButtonProps {
  eventId: string;
  status: EventStatus;
  ticketTypesCount: number;
  onSuccess?: () => void;
  className?: string;
}

/**
 * Event publication trigger with ticket tier availability validation,
 * confirmation modal gating, and optimistic feedback.
 *
 * @param {PublishButtonProps} props Button parameters
 * @returns {React.ReactElement} Publish button action
 */
export function PublishButton({
  eventId,
  status,
  ticketTypesCount,
  onSuccess,
  className = '',
}: PublishButtonProps): React.ReactElement {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishEvent, { isLoading }] = usePublishEventMutation();

  const isPublished = status === 'PUBLISHED';
  const isCompleted = status === 'COMPLETED';
  const isCancelled = status === 'CANCELLED';
  const hasNoTiers = ticketTypesCount === 0;

  if (isPublished) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs uppercase font-bold tracking-wider ${className}`}
      >
        <Check size={14} />
        <span>Published</span>
      </div>
    );
  }

  if (isCompleted || isCancelled) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] font-mono text-xs uppercase tracking-wider ${className}`}
      >
        <span>{status}</span>
      </div>
    );
  }

  const handleConfirmPublish = async () => {
    try {
      await publishEvent(eventId).unwrap();
      toast.success('Event published successfully! It is now live for public attendees.');
      setConfirmOpen(false);
      onSuccess?.();
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr.message || 'Failed to publish event. Please ensure all details are valid.');
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        <button
          type="button"
          disabled={hasNoTiers || isLoading}
          onClick={() => setConfirmOpen(true)}
          className={`px-6 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider transition-all shadow-md flex items-center gap-2 ${
            hasNoTiers
              ? 'opacity-50 cursor-not-allowed'
              : 'hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] hover:shadow-lg'
          } ${className}`}
        >
          <Sparkles size={14} />
          <span>{isLoading ? 'Publishing...' : 'Publish Event'}</span>
        </button>

        {hasNoTiers && (
          <span className="flex items-center gap-1 text-[11px] font-mono text-amber-400">
            <AlertCircle size={12} />
            <span>Add at least one ticket tier before publishing</span>
          </span>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmPublish}
        title="Publish Event"
        description="Are you ready to publish this event? Once published, it will be visible on the public discovery page and attendees will be able to purchase tickets."
        confirmLabel="Publish Event Now"
        cancelLabel="Keep as Draft"
        isLoading={isLoading}
      />
    </>
  );
}

