import React from 'react';
import { Filter } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { EventCard } from './EventCard';
import type { EventSummary } from '../types/event.types';

export interface EventListProps extends React.HTMLAttributes<HTMLDivElement> {
  events: EventSummary[];
  isLoading?: boolean;
  onClearFilters?: () => void;
}

/**
 * Skeleton placeholder for discovery event cards during loading transitions.
 */
function EventCardSkeleton(): React.ReactElement {
  return (
    <div className="flex flex-col bg-[var(--surface)] border border-[var(--line)] rounded-3xl overflow-hidden animate-pulse">
      <div className="aspect-[16/9] w-full bg-[var(--band)]" />
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <div className="h-5 w-3/4 bg-[var(--band)] rounded-md" />
          <div className="h-3 w-full bg-[var(--band)] rounded-md" />
          <div className="h-3 w-2/3 bg-[var(--band)] rounded-md" />
        </div>
        <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between">
          <div className="h-4 w-24 bg-[var(--band)] rounded-md" />
          <div className="h-8 w-24 bg-[var(--band)] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/**
 * Responsive 3-column event grid displaying event cards, skeleton loading states,
 * or empty state indicators when no events match the active search/filter criteria.
 *
 * @param {EventListProps} props Component properties containing events collection and state flags
 * @returns {React.ReactElement} Event grid layout component
 */
export function EventList({
  events,
  isLoading = false,
  onClearFilters,
  className,
  ...props
}: EventListProps): React.ReactElement {
  if (isLoading) {
    return (
      <div
        className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className)}
        {...props}
      >
        {Array.from({ length: 6 }).map((_, index) => (
          <EventCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div
        className={cn(
          'text-center py-20 border border-dashed border-[var(--line)] rounded-3xl p-8 bg-[var(--surface)]/30',
          className
        )}
        {...props}
      >
        <div className="w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center mx-auto mb-4 text-[var(--muted)]">
          <Filter size={20} />
        </div>
        <h3 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
          No events match your criteria
        </h3>
        <p className="text-sm text-[var(--muted)] max-w-md mx-auto mt-1 mb-6">
          Try adjusting your search query, clearing filters, or browsing a different category.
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
    <div
      className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className)}
      {...props}
    >
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}

