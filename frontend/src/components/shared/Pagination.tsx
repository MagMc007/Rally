'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import type { PaginationMeta } from '@/types/api';

export interface PaginationProps extends React.HTMLAttributes<HTMLDivElement> {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  showItemCount?: boolean;
}

export function Pagination({
  meta,
  onPageChange,
  showItemCount = true,
  className,
  ...props
}: PaginationProps) {
  const { page, totalPages, total, limit, hasPrev, hasNext } = meta;

  if (totalPages <= 1) return null;

  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  // Generate page numbers with sliding window around current page
  const getPageNumbers = () => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('ellipsis');

      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);

      for (let i = start; i <= end; i++) pages.push(i);

      if (page < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row items-center justify-between gap-4 py-3 font-mono text-xs',
        className
      )}
      {...props}
    >
      {showItemCount && (
        <span className="text-[var(--muted)]">
          Showing <span className="font-bold text-[var(--fg)]">{startItem}</span> to{' '}
          <span className="font-bold text-[var(--fg)]">{endItem}</span> of{' '}
          <span className="font-bold text-[var(--fg)]">{total}</span> items
        </span>
      )}

      <div className="flex items-center gap-1.5 ml-auto">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrev}
          aria-label="Previous page"
          className="h-8 w-8 p-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {getPageNumbers().map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`ellipsis-${idx}`} className="px-2 text-[var(--muted)] select-none">
              ...
            </span>
          ) : (
            <Button
              key={`page-${p}`}
              variant={p === page ? 'default' : 'outline'}
              size="sm"
              onClick={() => onPageChange(p)}
              className="h-8 w-8 p-0"
            >
              {p}
            </Button>
          )
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNext}
          aria-label="Next page"
          className="h-8 w-8 p-0"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

