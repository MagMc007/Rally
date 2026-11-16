import React from 'react';
import { Filter } from 'lucide-react';
import { EventCard } from './EventCard';
import type { EventSummary } from '../types/event.types';

export interface EventListProps {
  events: EventSummary[];
  totalCount?: number;
  isLoading?: boolean;
  onClearFilters?: () => void;
  showCountBar?: boolean;
}

/**
 * 3-Column event grid strictly matching the Rally discovery design.
 * Features the uppercase events count bar, glowing thumbnail cards, and empty state.
 *
 * @param {EventListProps} props Component properties
 * @returns {React.ReactElement} Event grid layout
 */
export function EventList({
  events,
  totalCount,
  isLoading = false,
  onClearFilters,
  showCountBar = true,
}: EventListProps): React.ReactElement {
  if (isLoading) {
    return (
      <div className="discovery-events-grid">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="event-card-item animate-pulse">
            <div className="h-[200px] w-full bg-[var(--surface)]" />
            <div className="p-5 space-y-3">
              <div className="h-5 w-3/4 bg-[var(--surface)] rounded-md" />
              <div className="h-4 w-1/2 bg-[var(--surface)] rounded-md" />
              <div className="pt-3 border-t border-[var(--line)] h-4 w-20 bg-[var(--surface)] rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-20 border border-dashed border-[var(--line)] rounded-3xl p-8 bg-[var(--surface)]/20">
        <div className="w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center mx-auto mb-4 text-[var(--muted)]">
          <Filter size={20} />
        </div>
        <h3 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
          No events match your criteria
        </h3>
        <p className="text-sm text-[var(--muted)] max-w-md mx-auto mt-1 mb-6">
          Try adjusting your search query or selecting a different category filter.
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] font-mono text-xs uppercase tracking-wider text-[var(--fg)] hover:border-[var(--fg)] transition-colors"
          >
            Clear Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Events Count Section Header */}
      {showCountBar && (
        <div className="discovery-count-bar">
          <span>{totalCount !== undefined ? totalCount : events.length} EVENTS</span>
        </div>
      )}

      {/* 3-Column Events Grid */}
      <div className="discovery-events-grid">
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </div>
  );
}
