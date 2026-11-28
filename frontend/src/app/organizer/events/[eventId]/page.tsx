'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  BarChart3,
  Calendar,
  DollarSign,
  Edit,
  ExternalLink,
  MapPin,
  QrCode,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { useGetEventQuery, useDeleteEventMutation } from '@/features/events/api/eventsApi';
import { useListTicketTypesQuery } from '@/features/tickets/api/ticketsApi';
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge';
import { PublishButton } from '@/features/events/components/PublishButton';
import { TicketTypeList } from '@/features/tickets/components/TicketTypeList';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { LoadingState } from '@/components/shared/LoadingState';
import { ErrorState } from '@/components/shared/ErrorState';
import { formatDateTimeRange } from '@/lib/utils/date';
import { ROUTES } from '@/lib/constants/routes';
import type { ApiError } from '@/types/api';

/**
 * Event overview and control center for event organizers.
 * Surfaces lifecycle actions (publish, edit, delete), inventory breakdown,
 * and key performance metrics.
 *
 * @returns {React.ReactElement} Event overview dashboard
 */
export default function OrganizerEventOverviewPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams();
  const eventId = params.eventId as string;

  const [deleteOpen, setDeleteOpen] = useState(false);

  const {
    data: event,
    isLoading: isEventLoading,
    isError: isEventError,
    refetch,
  } = useGetEventQuery(eventId, { skip: !eventId });

  const {
    data: ticketTypes = [],
    isLoading: isTiersLoading,
  } = useListTicketTypesQuery(eventId, { skip: !eventId });

  const [deleteEventMutation, { isLoading: isDeleting }] = useDeleteEventMutation();

  if (isEventLoading || isTiersLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading event details and ticket tiers..." />
      </div>
    );
  }

  if (isEventError || !event) {
    return (
      <ErrorState
        title="Event Not Found"
        error="Could not locate this event or you do not have permission to view it."
        onRetry={() => {
          refetch();
        }}
      />
    );
  }

  const isDraft = event.status === 'DRAFT';
  const isCompleted = event.status === 'COMPLETED';
  const locationLabel = [event.venue, event.city].filter(Boolean).join(', ') || event.location;
  const dateRangeLabel = formatDateTimeRange(event.startAt, event.endAt);

  const soldCount =
    event.totalSold ?? ticketTypes.reduce((sum, t) => sum + (t.soldQuantity ?? 0), 0);
  const totalCapacity =
    event.totalCapacity ?? ticketTypes.reduce((sum, t) => sum + (t.quantity ?? 0), 0);
  const grossRevenue =
    event.grossRevenue ??
    ticketTypes
      .reduce((sum, t) => sum + (t.soldQuantity ?? 0) * Number(t.price ?? 0), 0)
      .toFixed(2);

  const handleDeleteEvent = async () => {
    try {
      await deleteEventMutation(eventId).unwrap();
      toast.success('Event deleted successfully.');
      setDeleteOpen(false);
      router.push(ROUTES.ORGANIZER.EVENTS);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr.message || 'Failed to delete event.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--line)]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-5xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
              {event.title}
            </h1>
            <EventStatusBadge status={event.status} size="md" />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[var(--muted)] mt-2">
            <span className="flex items-center gap-1.5">
              <Calendar size={13} className="text-emerald-400" />
              <span>{dateRangeLabel}</span>
            </span>

            <span className="flex items-center gap-1.5">
              <MapPin size={13} className="text-sky-400" />
              <span>{locationLabel}</span>
            </span>
          </div>
        </div>

        {/* Global Lifecycle Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isDraft && (
            <PublishButton
              eventId={event.id}
              status={event.status}
              ticketTypesCount={ticketTypes.length}
              onSuccess={refetch}
            />
          )}

          {!isCompleted && (
            <Link
              href={ROUTES.ORGANIZER.EDIT_EVENT(event.id)}
              className="px-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] font-mono text-xs uppercase font-bold tracking-wider text-[var(--fg)] hover:border-[var(--fg)] transition-all flex items-center gap-1.5"
            >
              <Edit size={13} />
              <span>Edit Details</span>
            </Link>
          )}

          <Link
            href={ROUTES.ORGANIZER.SALES(event.id)}
            className="px-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] font-mono text-xs uppercase font-bold tracking-wider text-[var(--fg)] hover:border-[var(--fg)] transition-all flex items-center gap-1.5"
          >
            <BarChart3 size={13} />
            <span>Sales</span>
          </Link>

          <Link
            href={ROUTES.ORGANIZER.ATTENDEES(event.id)}
            className="px-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] font-mono text-xs uppercase font-bold tracking-wider text-[var(--fg)] hover:border-[var(--fg)] transition-all flex items-center gap-1.5"
          >
            <Users size={13} />
            <span>Attendees</span>
          </Link>

          <Link
            href={ROUTES.EVENT_DETAIL(event.id)}
            className="px-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] font-mono text-xs uppercase text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-all flex items-center gap-1.5"
          >
            <ExternalLink size={13} />
            <span>Public Page</span>
          </Link>

          <Link
            href={ROUTES.ORGANIZER.EVENT_CHECK_IN(event.id)}
            className="px-4 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all flex items-center gap-1.5 shadow-sm"
          >
            <QrCode size={13} />
            <span>Gate Scan</span>
          </Link>

          {isDraft && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="p-2.5 rounded-full border border-rose-500/30 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 transition-all"
              title="Delete draft event"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] space-y-1">
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)] flex items-center gap-1.5">
            <DollarSign size={13} className="text-emerald-400" />
            <span>Gross Revenue</span>
          </span>
          <div className="text-2xl font-mono font-extrabold text-emerald-400">
            {Number(grossRevenue).toLocaleString()} ETB
          </div>
          <span className="text-[11px] font-mono text-[var(--muted)]">Calculated from sold tiers</span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] space-y-1">
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)] flex items-center gap-1.5">
            <Ticket size={13} className="text-sky-400" />
            <span>Tickets Sold</span>
          </span>
          <div className="text-2xl font-mono font-extrabold text-[var(--fg)]">
            {soldCount} / {totalCapacity}
          </div>
          <span className="text-[11px] font-mono text-[var(--muted)]">
            {totalCapacity > 0 ? Math.round((soldCount / totalCapacity) * 100) : 0}% capacity
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] space-y-1">
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Category
          </span>
          <div className="text-xl font-display font-extrabold text-[var(--fg)]">
            {event.category}
          </div>
          <span className="text-[11px] font-mono text-[var(--muted)]">Canonical category</span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] space-y-1">
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Lifecycle Status
          </span>
          <div className="text-xl font-display font-extrabold text-[var(--fg)]">
            {event.status}
          </div>
          <span className="text-[11px] font-mono text-[var(--muted)]">
            {isDraft ? 'Not live to public' : 'Discoverable'}
          </span>
        </div>
      </div>

      {/* Ticket Tiers Management Section */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
        <TicketTypeList
          eventId={event.id}
          ticketTypes={ticketTypes}
          isLocked={isCompleted}
        />
      </section>

      {/* Description & Policies Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-3">
          <h3 className="font-display font-extrabold text-lg uppercase tracking-tight text-[var(--fg)]">
            Event Description
          </h3>
          <p className="text-sm text-[var(--muted)] whitespace-pre-line leading-relaxed">
            {event.description || 'No description provided.'}
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-3">
          <h3 className="font-display font-extrabold text-lg uppercase tracking-tight text-[var(--fg)]">
            Admission & Entry Policies
          </h3>
          <p className="text-xs font-mono text-[var(--muted)] whitespace-pre-line leading-relaxed">
            {event.policies || 'Standard gate check-in admission rules apply.'}
          </p>
        </div>
      </div>

      {/* Deletion Confirmation Modal */}
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteEvent}
        title="Delete Draft Event"
        description="Are you sure you want to permanently delete this event? All configured tiers and event data will be removed. This cannot be undone."
        confirmLabel="Delete Event"
        cancelLabel="Cancel"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
}
