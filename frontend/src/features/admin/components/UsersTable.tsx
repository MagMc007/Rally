import React from 'react';
import { Button } from '@/components/ui/button';
import { DataTable, type Column, Pagination } from '@/components/shared';
import { RoleBadge, type AdminUserListItem } from '@/features/users';
import { formatDate } from '@/lib/utils/date';
import type { PaginationMeta } from '@/types/api';

/**
 * Props accepted by the administrative user directory table.
 */
export interface UsersTableProps {
  users: AdminUserListItem[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onChangeRole: (user: AdminUserListItem) => void;
}

/**
 * Renders a paginated directory of user accounts with role badges and a role
 * change control. Contact details are never implied or fabricated.
 *
 * @param {UsersTableProps} props User rows, pagination and role-change handler
 * @returns {React.ReactElement} User directory table
 */
export function UsersTable({
  users,
  meta,
  isLoading = false,
  onPageChange,
  onChangeRole,
}: UsersTableProps): React.ReactElement {
  const columns: Column<AdminUserListItem>[] = [
    {
      header: 'User',
      cell: (user) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-bold text-sm text-[var(--fg)]">{user.name}</span>
          {user.username && (
            <span className="font-mono text-[0.7rem] text-[var(--muted)]">@{user.username}</span>
          )}
        </div>
      ),
    },
    {
      header: 'Role',
      cell: (user) => <RoleBadge role={user.role} />,
    },
    {
      header: 'Registered',
      cell: (user) => (
        <span className="font-mono text-xs text-[var(--muted)]">
          {formatDate(user.createdAt, 'MMM d, yyyy')}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (user) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono text-[0.65rem] uppercase tracking-wider"
          onClick={() => onChangeRole(user)}
        >
          Change role
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={users}
        isLoading={isLoading}
        emptyTitle="No users found"
        emptyDescription="Try a different search term or role filter."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
