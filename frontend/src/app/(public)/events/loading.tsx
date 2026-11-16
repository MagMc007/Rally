import React from 'react';

/**
 * Skeleton loading view for event discovery matching the screenshot layout.
 *
 * @returns {React.ReactElement} Loading skeleton placeholder
 */
export default function EventsLoading(): React.ReactElement {
  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        {/* Header Block Skeleton */}
      <div className="attendee-header-block space-y-2">
        <div className="h-3 w-28 bg-[var(--surface)] border border-[var(--line)] rounded-full animate-pulse" />
        <div className="h-12 w-64 bg-[var(--surface)] border border-[var(--line)] rounded-2xl animate-pulse" />
      </div>

      {/* Search Bar Skeleton */}
      <div className="h-12 w-full bg-[var(--surface)] border border-[var(--line)] rounded-full mb-5 animate-pulse" />

      {/* Category Pills Skeleton */}
      <div className="flex items-center gap-2 mb-5 overflow-hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-24 bg-[var(--surface)] border border-[var(--line)] rounded-full flex-shrink-0 animate-pulse"
          />
        ))}
      </div>

      {/* Dropdown Filters Grid Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 max-w-[840px] gap-3 mb-8">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-1">
            <div className="h-3 w-12 bg-[var(--surface)] rounded animate-pulse" />
            <div className="h-10 w-full bg-[var(--surface)] border border-[var(--line)] rounded-lg animate-pulse" />
          </div>
        ))}
      </div>

      {/* Featured Card Skeleton */}
      <div className="h-72 w-full bg-[var(--surface)] border border-[var(--line)] rounded-2xl mb-10 animate-pulse" />

      {/* 3-Column Events Grid Skeleton */}
      <div className="discovery-events-grid">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="event-card-item animate-pulse">
            <div className="h-[200px] w-full bg-[var(--band)]" />
            <div className="p-5 space-y-3">
              <div className="h-5 w-3/4 bg-[var(--surface)] rounded-md" />
              <div className="h-4 w-1/2 bg-[var(--surface)] rounded-md" />
              <div className="pt-3 border-t border-[var(--line)] h-4 w-20 bg-[var(--surface)] rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
  );
}
