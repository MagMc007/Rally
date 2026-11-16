import React from 'react';

/**
 * Skeleton placeholder for event discovery catalog matching the neo-brutalist structure.
 *
 * @returns {React.ReactElement} Loading skeleton view
 */
export default function EventsLoading(): React.ReactElement {
  return (
    <div className="wrap py-8 sm:py-12">
      {/* Page Header Skeleton */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 pb-6 border-b border-[var(--line)]">
        <div className="space-y-2">
          <div className="h-3 w-40 bg-[var(--surface)] border border-[var(--line)] rounded-full animate-pulse" />
          <div className="h-10 w-72 sm:w-96 bg-[var(--surface)] border border-[var(--line)] rounded-2xl animate-pulse" />
          <div className="h-4 w-64 sm:w-80 bg-[var(--surface)] border border-[var(--line)] rounded-lg animate-pulse" />
        </div>
      </div>

      {/* Filter Toolbar Skeleton */}
      <div className="space-y-4 mb-8">
        <div className="h-11 max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-full animate-pulse" />
        <div className="flex items-center gap-2 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="h-8 w-20 bg-[var(--surface)] border border-[var(--line)] rounded-full flex-shrink-0 animate-pulse"
            />
          ))}
        </div>
      </div>

      {/* Events Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col bg-[var(--surface)] border border-[var(--line)] rounded-3xl overflow-hidden animate-pulse shadow-md"
          >
            <div className="aspect-[16/9] w-full bg-[var(--band)]" />
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="h-5 w-3/4 bg-[var(--band)] rounded-md" />
                <div className="h-3 w-full bg-[var(--band)] rounded-md" />
                <div className="h-3 w-2/3 bg-[var(--band)] rounded-md" />
              </div>
              <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between">
                <div className="h-4 w-28 bg-[var(--band)] rounded-md" />
                <div className="h-8 w-24 bg-[var(--band)] rounded-xl" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

