'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { EventForm } from '@/features/events/components/EventForm';
import { ROUTES } from '@/lib/constants/routes';
import type { EventDetail } from '@/features/events/types/event.types';

/**
 * Event creation page hosting the multi-step EventForm.
 *
 * @returns {React.ReactElement} Event creation view
 */
export default function NewEventPage(): React.ReactElement {
  const router = useRouter();

  const handleSuccess = (created: EventDetail) => {
    router.push(ROUTES.ORGANIZER.EVENT_OVERVIEW(created.id));
  };

  const handleCancel = () => {
    router.push(ROUTES.ORGANIZER.EVENTS);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
        <div>
          <Link
            href={ROUTES.ORGANIZER.EVENTS}
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] mb-2 transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Back to My Events</span>
          </Link>

          <h1 className="text-3xl sm:text-4xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
            Create New Event
          </h1>
          <p className="text-xs font-mono text-[var(--muted)] mt-1">
            Fill in your event details. Once created, you can configure ticket tiers and publish it
            for attendees.
          </p>
        </div>
      </div>

      {/* Form Card */}
      <EventForm
        mode="create"
        onSuccess={handleSuccess}
        onCancel={handleCancel}
      />
    </div>
  );
}

