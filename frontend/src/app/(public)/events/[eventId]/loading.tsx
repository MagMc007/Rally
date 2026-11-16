import React from 'react';

/**
 * Skeleton loading placeholder for event detail view matching the hybrid two-column layout.
 *
 * @returns {React.ReactElement} Loading skeleton view
 */
export default function EventDetailLoading(): React.ReactElement {
  return (
    <div className="wrap py-6 sm:py-10">
      <div className="h-4 w-32 bg-[var(--surface)] border border-[var(--line)] rounded-full mb-6 animate-pulse" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column Skeletons */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[16/9] w-full rounded-3xl bg-[var(--surface)] border border-[var(--line)] animate-pulse shadow-xl" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="h-20 rounded-2xl bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
            <div className="h-20 rounded-2xl bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
            <div className="h-20 rounded-2xl bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
          </div>
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-3 animate-pulse">
            <div className="h-5 w-40 bg-[var(--band)] rounded-md" />
            <div className="h-4 w-full bg-[var(--band)] rounded-md" />
            <div className="h-4 w-full bg-[var(--band)] rounded-md" />
            <div className="h-4 w-3/4 bg-[var(--band)] rounded-md" />
          </div>
        </div>

        {/* Right Column Island Skeleton */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-6 animate-pulse shadow-2xl">
            <div className="h-4 w-28 bg-[var(--band)] rounded-md" />
            <div className="h-8 w-48 bg-[var(--band)] rounded-lg" />
            <div className="space-y-3">
              <div className="h-20 rounded-2xl bg-[var(--band)]" />
              <div className="h-20 rounded-2xl bg-[var(--band)]" />
            </div>
            <div className="h-12 w-full rounded-xl bg-[var(--band)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

