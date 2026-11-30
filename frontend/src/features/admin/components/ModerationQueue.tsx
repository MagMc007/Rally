import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  DataTable,
  EventDateTime,
  Pagination,
  StatusBadge,
  type Column,
} from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { PaginationMeta } from '@/types/api';
import type { EventSummary } from '@/features/events';

/**
 * Props accepted by the administrative moderation queue.
 */
export interface ModerationQueueProps {
  events: EventSummary[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onModerate: (event: EventSummary) => void;
}

/**
 * Renders flagged, removed or approved events with inspection and moderation
 * actions. Event titles and reasons are rendered as text only.
 *
 * @param {ModerationQueueProps} props Event rows and moderation handler
 * @returns {React.ReactElement} Moderation table
 */
export function ModerationQueue({
  events,
  meta,
  isLoading = false,
  onPageChange,
  onModerate,
}: ModerationQueueProps): React.ReactElement {
  const columns: Column<EventSummary>[] = [
    {
      header: 'Event',
      cell: (event) => (
        <div className="flex flex-col gap-0.5 max-w-xs">
          <span className="font-bold text-sm text-[var(--fg)] truncate">{event.title}</span>
          <span className="font-mono text-[0.7rem] text-[var(--muted)] uppercase">{event.category}</span>
        </div>
      ),
    },
    {
      header: 'Organizer',
      cell: (event) => (
        <span className="text-xs text-[var(--muted)]">{event.organizer?.name ?? 'Unknown'}</span>
      ),
    },
    {
      header: 'Date & venue',
      cell: (event) => (
        <div className="flex flex-col gap-1">
          <EventDateTime startAt={event.startAt} format="date-only" showIcon={false} />
          <span className="font-mono text-[0.7rem] text-[var(--muted)]">{event.location}</span>
        </div>
      ),
    },
    {
      header: 'Moderation',
      cell: (event) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={event.moderationStatus} type="moderation" />
          {event.moderationReason && (
            <span className="max-w-[16rem] truncate text-[0.7rem] font-mono text-[var(--muted)]">
              {event.moderationReason}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Actions',
      cell: (event) => (
        <div className="flex items-center justify-end gap-2">
          <Button asChild variant="outline" size="sm" className="font-mono text-[0.65rem] uppercase">
            <Link href={ROUTES.EVENT_DETAIL(event.id)} target="_blank" rel="noopener noreferrer">
              Inspect
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            className="font-mono text-[0.65rem] uppercase"
            onClick={() => onModerate(event)}
          >
            Moderate
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={events}
        isLoading={isLoading}
        emptyTitle="No events to moderate"
        emptyDescription="Events requiring review will appear here."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
