'use client';

import React from 'react';
import { Pagination } from '@/components/shared/Pagination';
import { useEventFilters } from '../hooks/useEventFilters';
import type { PaginationMeta } from '@/types/api';

export interface EventPaginationProps {
  meta: PaginationMeta;
}

/**
 * Client-side pagination bridge connecting discovery metadata with URL filter parameter updates.
 *
 * @param {EventPaginationProps} props Component properties containing pagination metadata
 * @returns {React.ReactElement} Connected pagination control
 */
export function EventPagination({ meta }: EventPaginationProps): React.ReactElement {
  const { setPage } = useEventFilters();

  return <Pagination meta={meta} onPageChange={setPage} className="mt-8 pt-6 border-t border-[var(--line)]" />;
}

