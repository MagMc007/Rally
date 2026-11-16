'use client';

import React, { useState } from 'react';
import { ArrowRight, Info, AlertCircle, Ticket } from 'lucide-react';
import { formatMoney } from '@/lib/utils/money';
import { cn } from '@/lib/utils/cn';
import type { EventStatus } from '@/types/common';
import { useListTicketTypesQuery } from '../api/eventsApi';
import type { TicketTypeTier } from '../types/event.types';

export interface TicketTierIslandProps {
  eventId: string;
  eventStatus: EventStatus;
}

/**
 * Skeleton placeholder for ticket tiers during network fetching or revalidation.
 */
function TicketTiersSkeleton(): React.ReactElement {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="p-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 animate-pulse space-y-2"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 bg-[var(--band)] rounded-md" />
            <div className="h-4 w-16 bg-[var(--band)] rounded-md" />
          </div>
          <div className="h-3 w-48 bg-[var(--band)] rounded-md" />
        </div>
      ))}
    </div>
  );
}

/**
 * Live Client Component island displaying real-time ticket inventory and pricing tiers.
 * Subscribes to RTK Query with 30-second background polling and window focus revalidation.
 *
 * @param {TicketTierIslandProps} props Component properties containing event UUID and status
 * @returns {React.ReactElement} Live ticket selection island
 */
export function TicketTierIsland({
  eventId,
  eventStatus,
}: TicketTierIslandProps): React.ReactElement {
  const { data: ticketTypes, isLoading, isError, refetch } = useListTicketTypesQuery(eventId, {
    pollingInterval: 30000,
    refetchOnFocus: true,
  });

  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);

  const isClosed = eventStatus === 'CLOSED';
  const isCompleted = eventStatus === 'COMPLETED';
  const isUnavailable = isClosed || isCompleted;

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-2xl space-y-6">
      {/* Island Section Header */}
      <div>
        <span className="font-mono text-xs uppercase tracking-wider text-emerald-400 font-bold">
          Ticket Selection
        </span>
        <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
          Choose Your Pass
        </h2>
      </div>

      {/* Lifecycle Status Notice if Closed or Completed */}
      {isUnavailable && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start gap-2.5">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block uppercase tracking-wider font-mono">
              {isClosed ? 'Event Sold Out / Closed' : 'Event Completed'}
            </span>
            <span className="text-amber-400/90 mt-0.5 block leading-relaxed">
              {isClosed
                ? 'Ticket sales have concluded for this event. No additional passes can be reserved.'
                : 'This event has concluded. Ticket purchases are no longer active.'}
            </span>
          </div>
        </div>
      )}

      {/* Loading Skeletons */}
      {isLoading && <TicketTiersSkeleton />}

      {/* Network Error Fallback */}
      {isError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs space-y-2 text-center">
          <p>Failed to load real-time ticket availability.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-rose-500/40 text-xs font-mono uppercase text-rose-300 hover:text-white transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Ticket Tier Cards */}
      {!isLoading && !isError && ticketTypes && (
        <>
          {ticketTypes.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-[var(--line)] text-center text-xs font-mono text-[var(--muted)] space-y-2">
              <Ticket size={24} className="mx-auto text-[var(--muted)]" />
              <p>No ticket tiers have been published for this event yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {ticketTypes.map((tier: TicketTypeTier) => {
                const isSelected = selectedTierId === tier.id;
                const isSoldOut = tier.available <= 0 || isUnavailable;
                const priceFormatted = formatMoney(tier.price, { includeFree: true });

                return (
                  <div
                    key={tier.id}
                    onClick={() => {
                      if (!isSoldOut) {
                        setSelectedTierId(tier.id);
                      }
                    }}
                    className={cn(
                      'p-4 rounded-2xl border transition-all select-none',
                      isSelected && !isSoldOut
                        ? 'border-[var(--fg)] bg-[var(--bg)] shadow-md ring-1 ring-[var(--fg)]'
                        : isSoldOut
                        ? 'border-[var(--line)] bg-[var(--bg)]/40 opacity-60 cursor-not-allowed'
                        : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--muted)] cursor-pointer'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[var(--fg)]">{tier.name}</div>
                        {tier.description && (
                          <div className="text-xs text-[var(--muted)] mt-0.5 leading-relaxed">
                            {tier.description}
                          </div>
                        )}
                        {tier.purchaseLimit && (
                          <div className="text-[10px] font-mono text-[var(--muted)] mt-1">
                            Max {tier.purchaseLimit} per order
                          </div>
                        )}
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="text-base font-extrabold font-display text-[var(--fg)] tabular-nums">
                          {priceFormatted}
                        </span>
                        {tier.available <= 0 ? (
                          <span className="block text-[10px] font-mono text-rose-400 uppercase font-bold">
                            Sold Out
                          </span>
                        ) : (
                          <span className="block text-[10px] font-mono text-[var(--muted)] uppercase">
                            {tier.available} left
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Checkout Placeholder Action (Action wired in Milestone F6) */}
      <div className="pt-2 space-y-4">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="w-full py-3.5 px-4 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider flex items-center justify-center gap-2 opacity-50 cursor-not-allowed shadow-md"
        >
          <span>
            {isClosed ? 'Event Sold Out' : isCompleted ? 'Event Ended' : 'Hold Ticket & Checkout'}
          </span>
          <ArrowRight size={14} />
        </button>

        {/* Fair Checkout Guarantee Notice */}
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--muted)]">
          <Info size={15} className="flex-shrink-0 mt-0.5 text-sky-400" />
          <span>
            Your ticket is held for 10 minutes once checkout starts so no one takes your seat while
            paying.
          </span>
        </div>
      </div>
    </div>
  );
}

