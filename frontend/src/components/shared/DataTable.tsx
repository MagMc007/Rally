'use client';

import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from './EmptyState';
import { cn } from '@/lib/utils/cn';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (item: T) => React.ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T> extends React.HTMLAttributes<HTMLDivElement> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  keyExtractor?: (item: T, index: number) => string | number;
}

export function DataTable<T>({
  columns,
  data,
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display matching the criteria.',
  keyExtractor,
  className,
  ...props
}: DataTableProps<T>) {
  return (
    <div
      className={cn(
        'w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]',
        className
      )}
      {...props}
    >
      <Table>
        <TableHeader className="bg-[var(--band)]/50">
          <TableRow>
            {columns.map((col, idx) => (
              <TableHead
                key={`th-${idx}`}
                className={cn('font-mono font-bold text-xs', col.headerClassName)}
              >
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, rIdx) => (
              <TableRow key={`skeleton-row-${rIdx}`}>
                {columns.map((_, cIdx) => (
                  <TableCell key={`skeleton-cell-${rIdx}-${cIdx}`}>
                    <Skeleton className="h-4 w-full max-w-[120px]" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="p-0 border-0">
                <EmptyState
                  title={emptyTitle}
                  description={emptyDescription}
                  className="border-0 rounded-none bg-transparent py-12"
                />
              </TableCell>
            </TableRow>
          ) : (
            data.map((item, rowIdx) => {
              const rowKey = keyExtractor
                ? keyExtractor(item, rowIdx)
                : (item as { id?: string | number }).id || rowIdx;

              return (
                <TableRow key={`row-${rowKey}`}>
                  {columns.map((col, colIdx) => (
                    <TableCell key={`cell-${rowKey}-${colIdx}`} className={col.className}>
                      {col.cell
                        ? col.cell(item)
                        : col.accessorKey
                        ? String(item[col.accessorKey] ?? '')
                        : null}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}

