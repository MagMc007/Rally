'use client';

import React, { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/constants/error-codes';
import { ROUTES } from '@/lib/constants/routes';
import { buildQueryParams } from '@/lib/utils/url';
import type { EventSummary, ModerateEventAction } from '@/features/events';
import { useListModerationEventsQuery, useModerateEventMutation } from '@/features/events';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { ModerationQueue } from './ModerationQueue';
import { ModerateDialog } from './ModerateDialog';
import {
  parseModerationFilters,
  resolveModerationStatus,
  serializeModerationFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { ModerationFilters, ModerationTab } from '../types/admin.types';

const TABS: Array<{ value: ModerationTab; label: string }> = [
  { value: 'queue', label: 'Review queue' },
  { value: 'approved', label: 'Approved events' },
];

/**
 * Event moderation screen with a default review queue and an approved-events
 * tab. Moderation actions require an explicit reason where the backend does.
 *
 * @returns {React.ReactElement} Event moderation view
 */
export function AdminModerationView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(
    () => parseModerationFilters(searchParams.toString()),
    [searchParams]
  );
  const { data, isLoading, error, refetch } = useListModerationEventsQuery({
    status: resolveModerationStatus(filters.tab),
    page: filters.page,
    limit: filters.limit,
  });
  const [moderate, { isLoading: isModerating }] = useModerateEventMutation();
  const [target, setTarget] = useState<EventSummary | null>(null);
  const [mutationError, setMutationError] = useState<unknown>(null);

  const updateFilters = (changes: Partial<ModerationFilters>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeModerationFilters(next));
    router.replace(`${ROUTES.ADMIN.MODERATION}${query}`, { scroll: false });
  };

  const handleModerate = async (action: ModerateEventAction, reason?: string) => {
    if (!target) {
      return;
    }

    try {
      await moderate({ id: target.id, data: { action, reason } }).unwrap();
      toast.success('Moderation action applied.');
      setMutationError(null);
      setTarget(null);
    } catch (moderationFailure) {
      setMutationError(moderationFailure);
      toast.error(getErrorMessage(moderationFailure));
    }
  };

  const closeDialog = () => {
    setTarget(null);
    setMutationError(null);
  };

  return (
    <AdminPageShell
      title="Event Moderation"
      kicker="Platform Safety & Compliance"
      description="Inspect listings and apply approve, flag or remove decisions with a recorded reason."
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none" role="tablist">
        {TABS.map((tab) => {
          const isActive = filters.tab === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => updateFilters({ tab: tab.value })}
              className={`px-4 py-2 rounded-full font-mono text-xs uppercase font-bold tracking-wider transition-all shrink-0 ${
                isActive
                  ? 'bg-[var(--fg)] text-[var(--bg)] shadow-md'
                  : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data?.items.length)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="No events in this queue"
        emptyDescription={
          filters.tab === 'queue'
            ? 'Flagged and removed events will appear here.'
            : 'Approved events will appear here.'
        }
      >
        <ModerationQueue
          events={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onModerate={setTarget}
        />
      </AdminStateBoundary>

      {target ? (
        <ModerateDialog
          event={target}
          isOpen
          onClose={closeDialog}
          onConfirm={(action, reason) => {
            void handleModerate(action, reason);
          }}
          isLoading={isModerating}
          error={mutationError}
        />
      ) : null}
    </AdminPageShell>
  );
}
